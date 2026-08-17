# backend/app/tests/test_meal_generator.py
"""Unit tests for the MealPlanGenerator CP‑SAT solver.

These tests mock the data‑preparation step so we don't need a real database.
We verify:
1️⃣ A feasible plan is produced when the budget and macro targets can be met.
2️⃣ The solver raises ``AlgorithmInfeasibleError`` with the default (tight) tolerance.
3️⃣ When the ``relaxed`` flag is set, the same data becomes feasible (macro
   tolerance widens from ±15 % to ±25 %).
"""

import pytest
from typing import List, Dict, Any, Optional, cast

from sqlalchemy.ext.asyncio import AsyncSession

from backend.app.services.meal_generator import MealPlanGenerator, AlgorithmInfeasibleError

class MockProfile:
    def __init__(
        self,
        weekly_budget: float,
        calorie_target: Optional[int] = None,
        protein_target: Optional[int] = None,
        carb_target: Optional[int] = None,
        fat_target: Optional[int] = None,
        meal_preferences: Optional[List[str]] = None,
    ):
        self.weekly_budget = weekly_budget
        self.calorie_target = calorie_target
        self.protein_target = protein_target
        self.carb_target = carb_target
        self.fat_target = fat_target
        self.dietary_restrictions = {}
        self.meal_preferences = meal_preferences or ["Breakfast", "Lunch", "Dinner"]

class MockRecipe:
    def __init__(
        self,
        id_: int,
        cost_per_serving: float,
        calories: int,
        protein: float,
        carbs: float,
        fat: float,
    ):
        self.id = id_
        self.cost_per_serving = cost_per_serving
        self.calories = calories
        self.protein = protein
        self.carbs = carbs
        self.fat = fat
        self.tags = []

class MockDB:
    def add(self, instance):
        pass
    async def execute(self, *args, **kwargs):
        return None
    async def commit(self):
        pass
    async def refresh(self, instance):
        instance.id = 1

@pytest.fixture
def cheap_recipes() -> List[MockRecipe]:
    # Macros are sized around the profiles' per-meal targets (~target/3) so
    # that a day of 3 meals can actually land within the solver's macro
    # tolerance band. Recipe 3 is deliberately just outside the ±15% tight
    # band but inside the ±25% relaxed band on every macro, so relaxing
    # tolerance is what makes the cheap combination usable.
    return [
        MockRecipe(1, cost_per_serving=3.0, calories=700, protein=25.0, carbs=90.0, fat=25.0),
        MockRecipe(2, cost_per_serving=2.5, calories=680, protein=24.0, carbs=85.0, fat=24.0),
        MockRecipe(3, cost_per_serving=1.0, calories=550, protein=18.0, carbs=70.0, fat=18.0),
    ]

@pytest.fixture
def low_budget_profile() -> MockProfile:
    return MockProfile(
        weekly_budget=25.0,
        calorie_target=2000,
        protein_target=70,
        carb_target=250,
        fat_target=70,
    )

@pytest.fixture
def ample_budget_profile() -> MockProfile:
    return MockProfile(
        weekly_budget=200.0,
        calorie_target=2000,
        protein_target=70,
        carb_target=250,
        fat_target=70,
    )

def patch_prepare_data(generator: MealPlanGenerator, profile: MockProfile, recipes: List[MockRecipe]):
    async def _mock_prepare_data(user_id: int) -> Dict[str, Any]:
        scaled = []
        for r in recipes:
            scaled.append({
                "id": r.id,
                "cost_cents": int(r.cost_per_serving * 100),
                "calories": r.calories,
                "protein": int(r.protein * 10),
                "carbs": int(r.carbs * 10),
                "fat": int(r.fat * 10),
            })
        return {
            "profile": profile,
            "recipes": scaled,
            "meal_preferences": profile.meal_preferences,
        }
    generator._prepare_data = _mock_prepare_data

@pytest.mark.asyncio
async def test_successful_plan_with_ample_budget(ample_budget_profile, cheap_recipes):
    generator = MealPlanGenerator(db=cast(AsyncSession, MockDB()))
    patch_prepare_data(generator, ample_budget_profile, cheap_recipes)

    plan = await generator.generate(user_id=1)
    assert plan is not None
    assert hasattr(plan, "entries")
    assert len(plan.entries) == 7 * len(ample_budget_profile.meal_preferences)
    recipe_map = {r.id: r for r in cheap_recipes}
    total_cost_cents = sum(recipe_map[entry.recipe_id].cost_per_serving * 100 for entry in plan.entries)
    assert total_cost_cents <= ample_budget_profile.weekly_budget * 100

@pytest.mark.asyncio
async def test_infeasible_without_relaxation_and_successful_with_relaxation(low_budget_profile, cheap_recipes):
    generator = MealPlanGenerator(db=cast(AsyncSession, MockDB()))
    patch_prepare_data(generator, low_budget_profile, cheap_recipes)

    with pytest.raises(AlgorithmInfeasibleError):
        await generator.generate(user_id=1, relaxed=False)

    plan = await generator.generate(user_id=1, relaxed=True)
    assert plan is not None
    assert len(plan.entries) == 7 * len(low_budget_profile.meal_preferences)
    recipe_map = {r.id: r for r in cheap_recipes}
    total_cost_cents = sum(recipe_map[entry.recipe_id].cost_per_serving * 100 for entry in plan.entries)
    assert total_cost_cents <= low_budget_profile.weekly_budget * 100
