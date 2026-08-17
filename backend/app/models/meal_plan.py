"""
Defines the MealPlan and MealPlanEntry ORM models.
Tracks weekly meal planning generated for a user.
"""
from datetime import date
from decimal import Decimal
from typing import TYPE_CHECKING, List

from sqlalchemy import CheckConstraint, Date, ForeignKey, Integer, Numeric, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from backend.app.core.database import Base

if TYPE_CHECKING:
    from backend.app.models.recipe import Recipe
    from backend.app.models.user import User


class MealPlanEntry(Base):
    __tablename__ = "meal_plan_entries"
    __table_args__ = (
        CheckConstraint("day_of_week >= 0 AND day_of_week <= 6", name="ck_day_of_week"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    meal_plan_id: Mapped[int] = mapped_column(Integer, ForeignKey("meal_plans.id", ondelete="CASCADE"), nullable=False)
    # RESTRICT (not CASCADE): a recipe that's still referenced by any meal plan's
    # history cannot be deleted out from under it. See recipe.py's delete_recipe,
    # which converts the resulting IntegrityError into a friendly 409.
    recipe_id: Mapped[int] = mapped_column(Integer, ForeignKey("recipes.id", ondelete="RESTRICT"), nullable=False)

    # 0 = Monday, 6 = Sunday, or strings like "Monday"
    day_of_week: Mapped[int] = mapped_column(Integer, nullable=False)
    # e.g., "breakfast", "lunch", "dinner", "snack"
    meal_type: Mapped[str] = mapped_column(String(50), nullable=False)

    # Relationships
    meal_plan: Mapped["MealPlan"] = relationship("MealPlan", back_populates="entries")
    recipe: Mapped["Recipe"] = relationship("Recipe")


class MealPlan(Base):
    __tablename__ = "meal_plans"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    user_id: Mapped[int] = mapped_column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)

    start_date: Mapped[date] = mapped_column(Date, nullable=False)
    end_date: Mapped[date] = mapped_column(Date, nullable=False)
    total_cost: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False, default=0.00)

    # Relationships
    entries: Mapped[List["MealPlanEntry"]] = relationship(
        "MealPlanEntry", back_populates="meal_plan", cascade="all, delete-orphan"
    )
    user: Mapped["User"] = relationship("User")
