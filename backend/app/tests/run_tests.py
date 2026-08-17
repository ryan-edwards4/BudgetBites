"""Pure python test runner without pytest dependency for verification."""
import sys
import os
sys.path.insert(0, os.path.abspath("."))
import asyncio
from typing import List, Dict, Any, Optional, cast
from sqlalchemy.ext.asyncio import AsyncSession

from backend.app.models.user import User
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

class MockDB(AsyncSession):
    def __init__(self):
        # Do not call super() to avoid actual DB initialization
        pass
    def add(self, *args: Any, **kwargs: Any) -> None:
        pass
    async def commit(self, *args: Any, **kwargs: Any) -> None:
        pass
    async def refresh(self, instance: Any, *args: Any, **kwargs: Any) -> None:
        instance.id = 1
    async def execute(self, *args: Any, **kwargs: Any) -> Any:
        pass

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

async def test_successful_plan_with_ample_budget(ample_budget_profile, cheap_recipes):
    generator = MealPlanGenerator(db=MockDB())
    patch_prepare_data(generator, ample_budget_profile, cheap_recipes)

    plan = await generator.generate(user_id=1)
    assert plan is not None
    assert isinstance(plan.entries, list)
    assert len(plan.entries) == 7 * len(ample_budget_profile.meal_preferences)
    recipe_map = {r.id: r for r in cheap_recipes}
    total_cost_cents = sum(recipe_map[entry.recipe_id].cost_per_serving * 100 for entry in plan.entries)
    assert total_cost_cents <= ample_budget_profile.weekly_budget * 100

async def test_infeasible_without_relaxation_and_successful_with_relaxation(low_budget_profile, cheap_recipes):
    generator = MealPlanGenerator(db=MockDB())
    patch_prepare_data(generator, low_budget_profile, cheap_recipes)

    raised = False
    try:
        await generator.generate(user_id=1, relaxed=False)
    except AlgorithmInfeasibleError:
        raised = True
    assert raised, "Expected AlgorithmInfeasibleError with tight tolerance"

    plan = await generator.generate(user_id=1, relaxed=True)
    assert plan is not None
    assert isinstance(plan.entries, list)
    assert len(plan.entries) == 7 * len(low_budget_profile.meal_preferences)
    recipe_map = {r.id: r for r in cheap_recipes}
    total_cost_cents = sum(recipe_map[entry.recipe_id].cost_per_serving * 100 for entry in plan.entries)
    assert total_cost_cents <= low_budget_profile.weekly_budget * 100

async def test_dashboard_endpoint():
    from backend.app.api.dashboard import get_dashboard
    class MockUser:
        id = 1

    class MockQueryResult:
        def scalars(self):
            class ScalarResult:
                def all(self):
                    return []
            return ScalarResult()

    class MockDashboardDB(AsyncSession):
        def __init__(self):
            pass
        async def execute(self, *args: Any, **kwargs: Any) -> Any:
            return MockQueryResult()

    res = await get_dashboard(db=MockDashboardDB(), user=cast(User, MockUser()))
    assert "total_meals" in res
    assert "upcoming_groceries" in res
    assert "recent_recipes" in res
    assert res["total_meals"] == 0
    assert res["upcoming_groceries"] == []
    assert res["recent_recipes"] == []

async def main():
    print("Initializing test data ...")
    recipes = [
        MockRecipe(1, cost_per_serving=2.0, calories=500, protein=25.0, carbs=80.0, fat=22.0),
        MockRecipe(2, cost_per_serving=3.0, calories=550, protein=30.0, carbs=90.0, fat=25.0),
        MockRecipe(3, cost_per_serving=1.5, calories=500, protein=20.0, carbs=80.0, fat=20.0),
    ]

    ample_profile = MockProfile(
        weekly_budget=200.0,
        calorie_target=1550,
        protein_target=None,
        carb_target=None,
        fat_target=None,
    )

    low_profile = MockProfile(
        weekly_budget=200.0,
        calorie_target=2000,
        protein_target=None,
        carb_target=None,
        fat_target=None,
    )

    print("Running Test 1: Ample budget plan generation ...")
    await test_successful_plan_with_ample_budget(ample_profile, recipes)
    print(" -> PASS: Plan generated with 21 meal entries within budget!")

    print("Running Test 2: Infeasible fallback retry test ...")
    await test_infeasible_without_relaxation_and_successful_with_relaxation(low_profile, recipes)
    print(" -> PASS: Infeasibility error raised under tight constraints and successfully generated under relaxed tolerance!")

    print("Running Test 3: Dashboard endpoint structure test ...")
    await test_dashboard_endpoint()
    print(" -> PASS: Dashboard endpoint executed cleanly and returned expected structure!")

    print("\n-------------------------------------------")
    print("ALL CP-SAT SOLVER & API UNIT TESTS PASSED!")
    print("-------------------------------------------")

if __name__ == "__main__":
    asyncio.run(main())

