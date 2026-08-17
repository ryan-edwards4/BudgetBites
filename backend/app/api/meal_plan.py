# backend/app/api/meal_plan.py
"""API endpoints for generating and retrieving meal plans.
"""
from typing import List, cast
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select
from sqlalchemy.orm import selectinload

from backend.app.api.deps import get_current_user
from backend.app.core.database import get_async_session
from backend.app.services.meal_generator import MealPlanGenerator, AlgorithmInfeasibleError
from backend.app.models.meal_plan import MealPlan, MealPlanEntry
from backend.app.models.recipe import Recipe, RecipeIngredient
from backend.app.models.user import User
from backend.app.schemas.meal_plan import MealPlanResponse, MealPlanEntryUpdate

router = APIRouter(prefix="/meal-plans", tags=["meal-plans"])


@router.post(
    "/generate",
    response_model=MealPlanResponse,
    responses={
        400: {
            "description": "Infeasible plan – budget too low for nutrient targets.",
        }
    },
)
async def generate_meal_plan(
    *,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_async_session),
    relaxed: bool = False,
) -> MealPlanResponse:
    """Generate a weekly meal plan for the authenticated user.

    Tries standard macro tolerance (±15%), then relaxed (±30%), then flexible (±50%).
    If all attempts fail, returns a 400 response with diagnostic cause.
    """
    generator = MealPlanGenerator(db)
    user_id = cast(int, user.id)

    plan = None
    tolerances = [0.15, 0.30, 0.50] if not relaxed else [0.30, 0.50]

    for tol in tolerances:
        try:
            plan = await generator.generate(user_id, macro_tolerance=tol)
            if plan:
                break
        except AlgorithmInfeasibleError:
            continue

    if not plan:
        try:
            diagnosis = await generator.diagnose_infeasibility(user_id)
        except Exception:
            diagnosis = {"bottleneck": "Could not determine the exact cause."}

        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={
                "message": "No feasible meal plan could be found for your current budget and targets.",
                "diagnosis": diagnosis,
            },
        )


    # Reload with relationships for Pydantic schema
    query = select(MealPlan).where(MealPlan.id == plan.id).options(
        selectinload(MealPlan.entries)
        .selectinload(MealPlanEntry.recipe)
        .selectinload(Recipe.ingredient_associations)
        .selectinload(RecipeIngredient.ingredient)
    )
    res = await db.execute(query)
    full_plan = res.scalars().first()
    return MealPlanResponse.model_validate(full_plan)




@router.get("", response_model=List[MealPlanResponse])
async def list_meal_plans(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_async_session)
) -> List[MealPlan]:
    """Retrieve all meal plans generated for the current user."""
    query = select(MealPlan).where(MealPlan.user_id == current_user.id).order_by(
        MealPlan.start_date.desc()
    ).options(
        selectinload(MealPlan.entries)
        .selectinload(MealPlanEntry.recipe)
        .selectinload(Recipe.ingredient_associations)
        .selectinload(RecipeIngredient.ingredient)
    )
    result = await db.execute(query)
    return list(result.scalars().all())


@router.get("/{meal_plan_id}", response_model=MealPlanResponse)
async def get_meal_plan(
    meal_plan_id: int,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_async_session)
) -> MealPlan:
    """Retrieve a specific meal plan by ID for the current user."""
    query = select(MealPlan).where(
        MealPlan.id == meal_plan_id,
        MealPlan.user_id == current_user.id
    ).options(
        selectinload(MealPlan.entries)
        .selectinload(MealPlanEntry.recipe)
        .selectinload(Recipe.ingredient_associations)
        .selectinload(RecipeIngredient.ingredient)
    )
    result = await db.execute(query)
    plan = result.scalars().first()
    if not plan:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Meal plan not found."
        )
    return plan


@router.put("/{meal_plan_id}/entries/{entry_id}", response_model=MealPlanResponse)
async def update_meal_plan_entry(
    meal_plan_id: int,
    entry_id: int,
    entry_in: MealPlanEntryUpdate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_async_session),
) -> MealPlan:
    """Replace the recipe for a specific meal plan entry with another recipe from the library."""
    # 1. Fetch meal plan and verify ownership
    plan_query = select(MealPlan).where(
        MealPlan.id == meal_plan_id,
        MealPlan.user_id == current_user.id
    ).options(selectinload(MealPlan.entries).selectinload(MealPlanEntry.recipe))
    result = await db.execute(plan_query)
    plan = result.scalars().first()
    if not plan:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Meal plan not found.")

    # 2. Find target entry in this meal plan
    entry = next((e for e in plan.entries if e.id == entry_id), None)
    if not entry:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Meal plan entry not found in this plan.")

    # 3. Verify new recipe exists
    recipe_res = await db.execute(select(Recipe).where(Recipe.id == entry_in.recipe_id))
    new_recipe = recipe_res.scalars().first()
    if not new_recipe:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Target recipe not found in recipe library.")

    # 4. Update entry's recipe_id
    entry.recipe_id = new_recipe.id
    entry.recipe = new_recipe

    # 5. Recalculate total cost for the meal plan
    from decimal import Decimal
    total_cost = Decimal("0.00")
    for e in plan.entries:
        rec = new_recipe if e.id == entry_id else e.recipe
        if rec and rec.cost_per_serving is not None:
            total_cost += Decimal(str(rec.cost_per_serving))
    plan.total_cost = total_cost

    db.add(entry)
    db.add(plan)
    await db.commit()

    # 6. Reload full plan with relationships
    reload_query = select(MealPlan).where(MealPlan.id == meal_plan_id).options(
        selectinload(MealPlan.entries)
        .selectinload(MealPlanEntry.recipe)
        .selectinload(Recipe.ingredient_associations)
        .selectinload(RecipeIngredient.ingredient)
    )
    reload_res = await db.execute(reload_query)
    return reload_res.scalars().first()

