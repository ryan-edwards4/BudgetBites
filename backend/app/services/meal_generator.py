# backend/app/services/meal_generator.py
"""
Service layer for generating weekly meal plans using Google OR-Tools (CP‑SAT).

The core steps are:
1. **Data preparation** – Load the user's profile (including the ``meal_preferences``
   column) and all active recipes.  The numeric fields are scaled to integers because
   CP‑SAT only works with whole numbers.  Costs are stored in cents (``*100``) and
   macronutrients are stored with one decimal place (``*10``).
2. **Recipe filtering** – Recipes that conflict with the user's dietary restrictions
   (allergies, diet types) are removed *before* the model is built so the solver never
   needs to consider them.
3. **Variable definition** – Boolean variables ``x[day, slot, r_idx]`` indicate which
   recipe is chosen for a particular day and meal slot.  ``recipe_used[r_idx]`` tracks
   variety across the week.
4. **Constraints** – Exactly one recipe per slot/day; weekly budget (always tight);
   daily macro ranges with ±15 % (default) or ±25 % (relaxed) tolerance.
5. **Objective** – Maximise variety (distinct recipes) with a secondary term that
   prefers cheaper plans when variety is tied.
6. **Result mapping** – Convert solved variables back into ``MealPlan`` /
   ``MealPlanEntry`` ORM objects and persist them via the async session.
"""

from __future__ import annotations

import asyncio
import logging
from typing import List, Dict, Any, Optional, Sequence

logger = logging.getLogger(__name__)

from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select
from sqlalchemy import delete

from ortools.sat.python import cp_model

from backend.app.models.profile import Profile
from backend.app.models.recipe import Recipe
from backend.app.models.meal_plan import MealPlan, MealPlanEntry


class AlgorithmInfeasibleError(RuntimeError):
    """Raised when the CP‑SAT model cannot find a feasible solution.

    The calling API can catch this exception, present a warning to the user, and
    optionally retry with a looser macro tolerance.
    """


class MealPlanGenerator:
    """Generate a weekly meal plan for a given user.

    Parameters
    ----------
    db: AsyncSession
        The async SQLAlchemy session.
    """

    def __init__(self, db: AsyncSession) -> None:
        self.db = db

    # ------------------------------------------------------------------
    # Private helpers
    # ------------------------------------------------------------------

    async def _prepare_data(self, user_id: int) -> Dict[str, Any]:
        """Load the user's profile (including meal_preferences) and all active recipes.

        The numeric fields of recipes are scaled to integers for the CP-SAT solver.
        Returns a dict with keys ``profile``, ``recipes`` (scaled), and ``meal_preferences``.
        Also loads the user's saved-recipe ratings so the solver can prefer them.
        """
        # 1. Load profile
        profile_res = await self.db.execute(select(Profile).where(Profile.user_id == user_id))
        profile = profile_res.scalars().first()
        if profile is None:
            raise ValueError(f"Profile not found for user_id={user_id}")

        # 2. Load all active recipes
        recipes_res = await self.db.execute(select(Recipe))
        raw_recipes = recipes_res.scalars().all()

        # 3. Load user's saved recipe ratings (recipe_id -> personal_rating)
        from backend.app.models.saved_recipe import SavedRecipe
        ratings_res = await self.db.execute(
            select(SavedRecipe.recipe_id, SavedRecipe.personal_rating)
            .where(SavedRecipe.user_id == user_id)
        )
        user_ratings: Dict[int, float] = {
            row.recipe_id: float(row.personal_rating)
            for row in ratings_res.all()
            if row.personal_rating is not None
        }

        # 4. Filter out recipes conflicting with dietary restrictions
        restrictions: Dict = profile.dietary_restrictions or {}
        eligible = self._filter_recipes(list(raw_recipes), restrictions)

        if not eligible:
            raise AlgorithmInfeasibleError(
                "No recipes remain after applying your dietary restrictions. "
                "Please broaden your preferences or add more recipes to the library."
            )

        scaled_recipes = [
            self._scale_recipe(r, user_ratings.get(getattr(r, "id"), 0.0))
            for r in eligible
        ]

        # 5. Extract meal slot preferences (defaults are stored in the model)
        meal_prefs: List[str] = profile.meal_preferences or ["Breakfast", "Lunch", "Dinner"]

        return {
            "profile": profile,
            "recipes": scaled_recipes,
            "meal_preferences": meal_prefs,
        }

    @staticmethod
    def _filter_recipes(recipes: Sequence[Recipe], restrictions: Dict) -> List[Recipe]:
        """Remove recipes that conflict with the user's dietary restrictions.

        ``restrictions`` is the JSON stored in ``Profile.dietary_restrictions``.
        Expected shape::

            {
                "allergies": ["peanut", "gluten"],   # list of allergy tags
                "diets":     ["vegan"]               # list of diet‑type tags
            }

        A recipe is *excluded* when any of its tags appear in the user's allergy
        list.  Diet‑type filtering is intentionally left as a hook for future
        work (e.g. tagging recipes as ``vegan``/``vegetarian``).

        If a recipe has no ``tags`` attribute the filter passes it through so that
        legacy recipes are never silently removed.
        """
        allergies: List[str] = [a.lower() for a in restrictions.get("allergies", [])]

        if not allergies:
            return list(recipes)  # nothing to filter

        filtered = []
        for recipe in recipes:
            recipe_tags: List[str] = [
                t.lower() for t in (getattr(recipe, "tags", None) or [])
            ]
            if any(allergen in recipe_tags for allergen in allergies):
                logger.debug("Excluding recipe %d (%s) due to allergen match.", recipe.id, recipe.title)
                continue
            filtered.append(recipe)

        logger.info(
            "Recipe pool after dietary filtering: %d / %d recipes eligible.",
            len(filtered),
            len(recipes),
        )
        return filtered

    @staticmethod
    def _scale_recipe(recipe: Recipe, user_rating: float = 0.0) -> Dict[str, Any]:
        """Convert a recipe's decimal fields into integers for the solver.

        * ``cost_per_serving`` → cents (×100, min 50 cents)
        * ``protein``, ``carbs``, ``fat`` → tenths of a gram (×10)
        * ``calories``  → kept as-is (already an integer in the model)
        * ``user_rating`` → 0–5 float; stored for objective preference bonus.
        """
        raw_cost = getattr(recipe, "cost_per_serving", None)
        cost = float(raw_cost) if raw_cost is not None and float(raw_cost) > 0 else 1.00

        raw_protein = getattr(recipe, "protein", None)
        protein_val = float(raw_protein) if raw_protein is not None else 10.0

        raw_carbs = getattr(recipe, "carbs", None)
        carbs_val = float(raw_carbs) if raw_carbs is not None else 20.0

        raw_fat = getattr(recipe, "fat", None)
        fat_val = float(raw_fat) if raw_fat is not None else 5.0

        raw_cal = getattr(recipe, "calories", None)
        calories_val = int(raw_cal) if raw_cal is not None else 200

        return {
            "id": recipe.id,
            "cost_cents": int(cost * 100),
            "calories": calories_val,
            "protein": int(protein_val * 10),
            "carbs": int(carbs_val * 10),
            "fat": int(fat_val * 10),
            "user_rating": user_rating,
        }

    # ------------------------------------------------------------------
    # Public API
    # ------------------------------------------------------------------

    async def generate(self, user_id: int, *, relaxed: bool = False, macro_tolerance: float = 0.15) -> MealPlan:
        """Generate and persist a weekly ``MealPlan`` for *user_id*.

        The heavy CP-SAT solver is offloaded to a background thread via
        ``asyncio.to_thread`` so it never blocks the FastAPI event loop.

        ``relaxed=True`` widens the macro tolerance to at least ±25% (the
        API layer's own retry loop drives tolerance directly via
        ``macro_tolerance`` instead and never sets this flag; it exists for
        direct/manual callers).
        """
        if relaxed:
            macro_tolerance = max(macro_tolerance, 0.25)

        logger.info("Generating meal plan for user_id=%d (tolerance=±%.0f%%).", user_id, macro_tolerance * 100)

        data = await self._prepare_data(user_id)
        profile    = data["profile"]
        recipes    = data["recipes"]
        meal_prefs = data["meal_preferences"]

        # Build the model config dict to pass to the sync solver
        solver_config = {
            "recipes": recipes,
            "meal_prefs": meal_prefs,
            "weekly_budget_cents": int(float(profile.weekly_budget) * 100),
            "calorie_target": profile.calorie_target,
            "protein_target": profile.protein_target,
            "carb_target": profile.carb_target,
            "fat_target": profile.fat_target,
            "macro_tolerance": macro_tolerance,
        }

        # ── Offload the CPU-bound solver to a thread pool ──────────────────
        solution = await asyncio.to_thread(self._solve_sync, solver_config)

        if solution is None:
            raise AlgorithmInfeasibleError(
                f"No feasible meal plan could be found under tolerance ±{int(macro_tolerance * 100)}%."
            )


        # ── Map solution → ORM objects and persist ─────────────────────────
        from datetime import date, timedelta
        today   = date.today()
        start_d = today + timedelta(days=(7 - today.weekday()) % 7)
        end_d   = start_d + timedelta(days=6)

        recipe_ids = [r["id"] for r in recipes]

        meal_plan = MealPlan(
            user_id=user_id,
            start_date=start_d,
            end_date=end_d,
            total_cost=round(solution["total_cost_cents"] / 100.0, 2),
        )
        entries: List[MealPlanEntry] = []

        DAYS     = 7
        num_slots = len(meal_prefs)

        for d in range(DAYS):
            for s_idx, slot_name in enumerate(meal_prefs):
                chosen_r_idx = solution["assignments"].get((d, s_idx))
                if chosen_r_idx is None:
                    logger.warning("No recipe assigned for day=%d slot=%s – skipping.", d, slot_name)
                    continue
                entries.append(
                    MealPlanEntry(
                        day_of_week=d,
                        meal_type=slot_name,
                        recipe_id=recipe_ids[chosen_r_idx],
                    )
                )

        meal_plan.entries = entries

        await self.db.execute(
            delete(MealPlan).where(
                MealPlan.user_id == user_id,
                MealPlan.start_date == start_d,
                MealPlan.end_date == end_d,
            )
        )

        self.db.add(meal_plan)
        await self.db.commit()
        await self.db.refresh(meal_plan)

        logger.info(
            "Meal plan id=%d created for user_id=%d with %d entries.",
            meal_plan.id, user_id, len(entries),
        )
        return meal_plan

    @staticmethod
    def _solve_sync(cfg: Dict[str, Any]) -> Optional[Dict[str, Any]]:
        """Synchronous CP-SAT solve — runs in a thread pool via asyncio.to_thread.

        Returns a dict with ``assignments`` and ``total_cost_cents`` on success,
        or ``None`` if the model is infeasible.
        """
        recipes    = cfg["recipes"]
        meal_prefs = cfg["meal_prefs"]
        weekly_budget_cents = cfg["weekly_budget_cents"]
        MACRO_TOLERANCE = cfg.get("macro_tolerance", 0.15)
        DAYS = 7
        num_slots = len(meal_prefs)
        num_recipes = len(recipes)

        model  = cp_model.CpModel()
        solver = cp_model.CpSolver()

        x: Dict[tuple, Any] = {}
        for d in range(DAYS):
            for s in range(num_slots):
                for r in range(num_recipes):
                    x[(d, s, r)] = model.new_bool_var(f"x_{d}_{s}_{r}")

        recipe_used: Dict[int, Any] = {}
        for r in range(num_recipes):
            recipe_used[r] = model.new_bool_var(f"used_{r}")
            model.add_max_equality(
                recipe_used[r],
                [x[(d, s, r)] for d in range(DAYS) for s in range(num_slots)],
            )

        for d in range(DAYS):
            for s in range(num_slots):
                model.add_exactly_one(x[(d, s, r)] for r in range(num_recipes))

        total_cost_expr = cp_model.LinearExpr.Sum(
            [x[(d, s, r)] * recipes[r]["cost_cents"]
             for d in range(DAYS) for s in range(num_slots) for r in range(num_recipes)]
        )
        model.add(total_cost_expr <= weekly_budget_cents)

        def _bounds(target: Optional[int], scale: int = 1):
            if target is None:
                return None, None
            lo = max(0, int(target * (1.0 - MACRO_TOLERANCE) * scale))
            hi = int(target * (1.0 + MACRO_TOLERANCE) * scale)
            return lo, hi

        cal_lo,  cal_hi  = _bounds(cfg["calorie_target"])
        prot_lo, prot_hi = _bounds(cfg["protein_target"], scale=10)
        carb_lo, carb_hi = _bounds(cfg["carb_target"],    scale=10)
        fat_lo,  fat_hi  = _bounds(cfg["fat_target"],     scale=10)

        for d in range(DAYS):
            day_cal  = cp_model.LinearExpr.Sum([x[(d, s, r)] * recipes[r]["calories"] for s in range(num_slots) for r in range(num_recipes)])
            day_prot = cp_model.LinearExpr.Sum([x[(d, s, r)] * recipes[r]["protein"]  for s in range(num_slots) for r in range(num_recipes)])
            day_carb = cp_model.LinearExpr.Sum([x[(d, s, r)] * recipes[r]["carbs"]    for s in range(num_slots) for r in range(num_recipes)])
            day_fat  = cp_model.LinearExpr.Sum([x[(d, s, r)] * recipes[r]["fat"]      for s in range(num_slots) for r in range(num_recipes)])

            if cal_lo  is not None: model.add(day_cal  >= cal_lo);  model.add(day_cal  <= cal_hi)
            if prot_lo is not None: model.add(day_prot >= prot_lo); model.add(day_prot <= prot_hi)
            if carb_lo is not None: model.add(day_carb >= carb_lo); model.add(day_carb <= carb_hi)
            if fat_lo  is not None: model.add(day_fat  >= fat_lo);  model.add(day_fat  <= fat_hi)

        variety_weight = weekly_budget_cents + 1
        variety_term   = cp_model.LinearExpr.Sum([recipe_used[r] for r in range(num_recipes)])
        savings_term   = weekly_budget_cents - total_cost_expr

        preference_bonus = 0
        for r in range(num_recipes):
            user_rating = recipes[r].get("user_rating", 0.0)
            if user_rating >= 4.0:
                bonus_per_use = int(user_rating * 500)
                uses_expr = cp_model.LinearExpr.Sum(
                    [x[(d, s, r)] for d in range(DAYS) for s in range(num_slots)]
                )
                preference_bonus = preference_bonus + uses_expr * bonus_per_use

        model.maximize(variety_term * variety_weight + savings_term + preference_bonus)

        logger.info("Invoking CP-SAT solver (thread) …")
        status = solver.solve(model)
        logger.info("Solver status: %s  wall_time=%.3fs", solver.status_name(status), solver.wall_time)

        if status not in (cp_model.OPTIMAL, cp_model.FEASIBLE):
            return None

        assignments = {}
        for d in range(DAYS):
            for s in range(num_slots):
                for r in range(num_recipes):
                    if solver.boolean_value(x[(d, s, r)]):
                        assignments[(d, s)] = r
                        break

        return {
            "assignments": assignments,
            "total_cost_cents": solver.value(total_cost_expr),
        }

    async def diagnose_infeasibility(self, user_id: int) -> Dict[str, Any]:
        """Run fast diagnostic solves to explain WHY the main solve failed.

        Returns a dict with human-readable strings:
          - ``cheapest_weekly_cost``: minimum cost regardless of macros
          - ``max_daily_protein``:    maximum protein achievable within budget
          - ``bottleneck``:           a short plain-English explanation
        """
        data = await self._prepare_data(user_id)
        profile = data["profile"]
        recipes = data["recipes"]
        meal_prefs = data["meal_preferences"]

        budget_cents = int(float(profile.weekly_budget) * 100)

        # Run two quick diagnostic solvers in background threads concurrently
        cheapest, max_prot = await asyncio.gather(
            asyncio.to_thread(self._diag_cheapest, recipes, meal_prefs),
            asyncio.to_thread(self._diag_max_protein, recipes, meal_prefs, budget_cents),
        )

        budget_dollars = budget_cents / 100.0
        cheapest_dollars = cheapest / 100.0 if cheapest is not None else None

        bottleneck = "Unknown constraint conflict."

        if cheapest_dollars is not None and cheapest_dollars > budget_dollars:
            bottleneck = (
                f"The cheapest possible 7-day plan using your recipes costs "
                f"${cheapest_dollars:.2f}, but your weekly budget is only ${budget_dollars:.2f}. "
                f"Try raising your budget by at least ${cheapest_dollars - budget_dollars:.2f}, "
                f"or add cheaper recipes to the library."
            )
        elif profile.protein_target and max_prot is not None:
            max_prot_grams = max_prot / 10.0  # un-scale from ×10
            if max_prot_grams < profile.protein_target * 0.75:
                bottleneck = (
                    f"Within your ${budget_dollars:.2f} budget, the maximum achievable daily protein "
                    f"is ~{max_prot_grams:.0f}g, but your target is {profile.protein_target}g/day. "
                    f"Try lowering your protein target or raising your budget."
                )
            else:
                bottleneck = (
                    f"Your budget (${budget_dollars:.2f}/week) and macro targets are in conflict. "
                    f"Try relaxing your calorie or macro targets in Settings."
                )

        return {
            "cheapest_weekly_cost": cheapest_dollars,
            "max_daily_protein_grams": round(max_prot / 10.0, 1) if max_prot is not None else None,
            "weekly_budget": budget_dollars,
            "bottleneck": bottleneck,
        }

    @staticmethod
    def _diag_cheapest(recipes: List[Dict], meal_prefs: List[str]) -> Optional[int]:
        """Return the minimum weekly cost (in cents) ignoring all macro constraints."""
        DAYS = 7
        num_slots   = len(meal_prefs)
        num_recipes = len(recipes)

        model  = cp_model.CpModel()
        solver = cp_model.CpSolver()
        x: Dict[tuple, Any] = {}
        for d in range(DAYS):
            for s in range(num_slots):
                for r in range(num_recipes):
                    x[(d, s, r)] = model.new_bool_var(f"x_{d}_{s}_{r}")
                model.add_exactly_one(x[(d, s, r)] for r in range(num_recipes))

        total_cost = cp_model.LinearExpr.Sum(
            [x[(d, s, r)] * recipes[r]["cost_cents"] for d in range(DAYS) for s in range(num_slots) for r in range(num_recipes)]
        )
        model.minimize(total_cost)

        status = solver.solve(model)
        if status in (cp_model.OPTIMAL, cp_model.FEASIBLE):
            return solver.value(total_cost)
        return None

    @staticmethod
    def _diag_max_protein(recipes: List[Dict], meal_prefs: List[str], budget_cents: int) -> Optional[int]:
        """Return the max achievable *daily* protein (in tenths-of-grams) within budget."""
        DAYS = 7
        num_slots   = len(meal_prefs)
        num_recipes = len(recipes)

        model  = cp_model.CpModel()
        solver = cp_model.CpSolver()
        x: Dict[tuple, Any] = {}
        for d in range(DAYS):
            for s in range(num_slots):
                for r in range(num_recipes):
                    x[(d, s, r)] = model.new_bool_var(f"x_{d}_{s}_{r}")
                model.add_exactly_one(x[(d, s, r)] for r in range(num_recipes))

        total_cost = cp_model.LinearExpr.Sum(
            [x[(d, s, r)] * recipes[r]["cost_cents"] for d in range(DAYS) for s in range(num_slots) for r in range(num_recipes)]
        )
        model.add(total_cost <= budget_cents)

        total_protein = cp_model.LinearExpr.Sum(
            [x[(d, s, r)] * recipes[r]["protein"] for d in range(DAYS) for s in range(num_slots) for r in range(num_recipes)]
        )
        model.maximize(total_protein)

        status = solver.solve(model)
        if status in (cp_model.OPTIMAL, cp_model.FEASIBLE):
            # Return daily average
            return solver.value(total_protein) // DAYS
        return None




