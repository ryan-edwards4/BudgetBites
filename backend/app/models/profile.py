"""
Defines the Profile ORM model.
Stores user settings including weekly budget, nutritional targets, dietary restrictions, and kitchen equipment.
"""
from decimal import Decimal
from typing import TYPE_CHECKING, Any, Dict, List, Optional

from sqlalchemy import ForeignKey, Integer, JSON, Numeric, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from backend.app.core.database import Base

if TYPE_CHECKING:
    from backend.app.models.user import User


class Profile(Base):
    __tablename__ = "profiles"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    user_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("users.id", ondelete="CASCADE"), unique=True, nullable=False
    )

    weekly_budget: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False)
    calorie_target: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    protein_target: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)  # in grams
    carb_target: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)     # in grams
    fat_target: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)      # in grams
    health_goal: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)

    # Storing lists/objects as JSON: e.g. ["peanut", "gluten"] or {"allergies": [], "diets": ["vegan"]}
    dietary_restrictions: Mapped[Dict[str, Any]] = mapped_column(JSON, nullable=False, default=dict)

    # Storing available kitchen tools: e.g. ["oven", "blender", "microwave"]
    kitchen_equipment: Mapped[List[str]] = mapped_column(JSON, nullable=False, default=list)

    # User‑selected meal slots (e.g., ["Breakfast", "Lunch", "Dinner", "Snack"]).
    # Stored as a list of strings; defaults to the three main meals.
    meal_preferences: Mapped[List[str]] = mapped_column(
        JSON, nullable=False, default=lambda: ["Breakfast", "Lunch", "Dinner"]
    )

    # Relationships
    user: Mapped["User"] = relationship("User", back_populates="profile")
