"""Dashboard API endpoint returning summary stats and analytics for the current user.
"""
from typing import Literal

from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select
from sqlalchemy.orm import selectinload
from sqlalchemy import func, and_

from backend.app.api.deps import get_current_user
from backend.app.core.database import get_async_session
from backend.app.models.meal_plan import MealPlan, MealPlanEntry
from backend.app.models.grocery_list import GroceryList, GroceryListItem
from backend.app.models.recipe import Recipe
from backend.app.models.user import User
from backend.app.models.profile import Profile

router = APIRouter()


@router.get("/dashboard", response_model=dict)
async def get_dashboard(
    db: AsyncSession = Depends(get_async_session),
    user: User = Depends(get_current_user),
) -> dict:
    """Basic dashboard summary.
    Returns total meals, upcoming groceries, and recent recipes.
    """
    user_id = user.id

    # 1. Total meals for current user across all meal plans
    result = await db.execute(
        select(MealPlan)
        .where(MealPlan.user_id == user_id)
        .options(selectinload(MealPlan.entries))
    )
    plans = result.scalars().all()
    total_meals = sum(len(p.entries) for p in plans)

    # 2. Upcoming grocery items (unchecked) for current user
    result = await db.execute(
        select(GroceryListItem)
        .join(GroceryList)
        .where(
            GroceryList.user_id == user_id,
            GroceryListItem.is_checked == False,
        )
        .options(selectinload(GroceryListItem.ingredient))
        .limit(10)
    )
    groceries = result.scalars().all()
    upcoming_items = [
        item.ingredient.name if item.ingredient else f"Item #{item.id}"
        for item in groceries
    ]

    # 3. Recent recipes (last 3 created)
    result = await db.execute(select(Recipe).order_by(Recipe.id.desc()).limit(3))
    recent_recipes = [r.title for r in result.scalars().all()]

    return {
        "total_meals": total_meals,
        "upcoming_groceries": upcoming_items,
        "recent_recipes": recent_recipes,
    }


# ---------------------------------------------------
# Budget History Endpoint
# ---------------------------------------------------
@router.get("/dashboard/budget-history", response_model=dict)
async def get_budget_history(
    db: AsyncSession = Depends(get_async_session),
    user: User = Depends(get_current_user),
    months: int = Query(6, ge=1, le=36),
) -> dict:
    """Return total spent per month for the last *months* months."""
    # Determine dialect from engine URL (db.bind is deprecated in SQLAlchemy 2.0 async)
    from backend.app.core.config import settings
    db_url = settings.DATABASE_URL.lower()
    if "sqlite" in db_url:
        month_expr = func.strftime("%Y-%m", MealPlan.start_date)
    else:
        # PostgreSQL / asyncpg
        month_expr = func.to_char(MealPlan.start_date, "YYYY-MM")

    result = await db.execute(
        select(
            month_expr.label("month"),
            func.sum(MealPlan.total_cost).label("total_spent"),
        )
        .where(MealPlan.user_id == user.id)
        .group_by(month_expr)
        .order_by(month_expr.desc())
        .limit(months)
    )
    rows = result.all()
    history = [{"month": row.month, "total_spent": float(row.total_spent)} for row in rows]
    return {"history": history}


# ---------------------------------------------------
# Nutrition Stats Endpoint (includes profile targets)
# ---------------------------------------------------
@router.get("/dashboard/nutrition-stats", response_model=dict)
async def get_nutrition_stats(
    db: AsyncSession = Depends(get_async_session),
    user: User = Depends(get_current_user),
    range: Literal["week", "month"] = "week",
) -> dict:
    """Return summed macros for the chosen time range based on meals in MealPlan.
    Also includes the user's profile targets so the frontend can render progress %.
    """
    from datetime import datetime, timedelta, timezone

    # Generate naive UTC datetime to avoid comparison errors with SQLAlchemy SQLite naive datetimes
    now = datetime.now(timezone.utc).replace(tzinfo=None)
    days = 30 if range == "month" else 7
    cutoff = now - timedelta(days=days)

    # Load profile for targets
    profile_res = await db.execute(select(Profile).where(Profile.user_id == user.id))
    profile = profile_res.scalars().first()

    targets = {
        "calories": (int(profile.calorie_target) * days) if profile and profile.calorie_target else None,
        "protein": (float(profile.protein_target) * days) if profile and profile.protein_target else None,
        "carbs": (float(profile.carb_target) * days) if profile and profile.carb_target else None,
        "fat": (float(profile.fat_target) * days) if profile and profile.fat_target else None,
        "weekly_budget": float(profile.weekly_budget) if profile and profile.weekly_budget else None,
        "health_goal": profile.health_goal if profile else None,
    }

    # Retrieve MealPlanEntries within cutoff
    result = await db.execute(
        select(MealPlanEntry)
        .join(MealPlan)
        .where(
            and_(
                MealPlan.user_id == user.id,
                MealPlan.start_date >= cutoff,
            )
        )
        .options(selectinload(MealPlanEntry.recipe))
    )
    entries = result.scalars().all()

    totals = {"calories": 0, "protein": 0.0, "carbs": 0.0, "fat": 0.0}
    for entry in entries:
        r = entry.recipe
        if r:
            totals["calories"] += r.calories or 0
            totals["protein"] += float(r.protein or 0)
            totals["carbs"] += float(r.carbs or 0)
            totals["fat"] += float(r.fat or 0)

    return {"range": range, "totals": totals, "targets": targets}
