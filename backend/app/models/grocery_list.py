"""
Defines the GroceryList and GroceryListItem ORM models.
Represents aggregated shopping lists derived from meal plans.
"""
from datetime import datetime
from decimal import Decimal
from typing import TYPE_CHECKING, List, Optional

from sqlalchemy import Boolean, DateTime, ForeignKey, Integer, Numeric, String, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from backend.app.core.database import Base

if TYPE_CHECKING:
    from backend.app.models.meal_plan import MealPlan
    from backend.app.models.recipe import Ingredient, Recipe
    from backend.app.models.user import User


class GroceryListItem(Base):
    __tablename__ = "grocery_list_items"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    grocery_list_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("grocery_lists.id", ondelete="CASCADE"), nullable=False
    )
    ingredient_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("ingredients.id", ondelete="CASCADE"), nullable=False
    )

    quantity: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False)
    unit: Mapped[str] = mapped_column(String(50), nullable=False)
    is_checked: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    estimated_price: Mapped[Optional[Decimal]] = mapped_column(Numeric(10, 2), nullable=True)

    # Relationships
    grocery_list: Mapped["GroceryList"] = relationship("GroceryList", back_populates="items")
    ingredient: Mapped["Ingredient"] = relationship("Ingredient")


class GroceryList(Base):
    __tablename__ = "grocery_lists"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    user_id: Mapped[int] = mapped_column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    meal_plan_id: Mapped[Optional[int]] = mapped_column(
        Integer, ForeignKey("meal_plans.id", ondelete="SET NULL"), nullable=True
    )
    # Optional: link grocery list directly to a recipe (for "Add to Grocery List" from recipe detail)
    recipe_id: Mapped[Optional[int]] = mapped_column(
        Integer, ForeignKey("recipes.id", ondelete="SET NULL"), nullable=True
    )

    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), nullable=False)

    # Relationships
    items: Mapped[List["GroceryListItem"]] = relationship(
        "GroceryListItem", back_populates="grocery_list", cascade="all, delete-orphan"
    )
    user: Mapped["User"] = relationship("User")
    meal_plan: Mapped[Optional["MealPlan"]] = relationship("MealPlan")
    recipe: Mapped[Optional["Recipe"]] = relationship("Recipe")
