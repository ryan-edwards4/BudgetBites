"""
Defines the Recipe, Ingredient, and RecipeIngredient (association) ORM models.
Manages the many-to-many relationship between recipes and ingredients, along with nutritional macros.
"""
from decimal import Decimal
from typing import List, Optional

from sqlalchemy import ForeignKey, Integer, JSON, Numeric, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from backend.app.core.database import Base


class RecipeIngredient(Base):
    __tablename__ = "recipe_ingredients"

    recipe_id: Mapped[int] = mapped_column(Integer, ForeignKey("recipes.id", ondelete="CASCADE"), primary_key=True)
    ingredient_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("ingredients.id", ondelete="CASCADE"), primary_key=True
    )
    quantity: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False)
    unit: Mapped[str] = mapped_column(String(50), nullable=False)  # e.g., "g", "ml", "pcs", "tbsp"

    # Relationships to access from association
    recipe: Mapped["Recipe"] = relationship("Recipe", back_populates="ingredient_associations")
    ingredient: Mapped["Ingredient"] = relationship("Ingredient", back_populates="recipe_associations")


class Ingredient(Base):
    __tablename__ = "ingredients"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    name: Mapped[str] = mapped_column(String(255), unique=True, index=True, nullable=False)

    # Optional metadata for ingredients if we calculate macros dynamically
    calories_per_unit: Mapped[Optional[Decimal]] = mapped_column(Numeric(10, 2), nullable=True)
    protein_per_unit: Mapped[Optional[Decimal]] = mapped_column(Numeric(10, 2), nullable=True)
    carbs_per_unit: Mapped[Optional[Decimal]] = mapped_column(Numeric(10, 2), nullable=True)
    fat_per_unit: Mapped[Optional[Decimal]] = mapped_column(Numeric(10, 2), nullable=True)
    estimated_price_per_unit: Mapped[Optional[Decimal]] = mapped_column(Numeric(10, 2), nullable=True)
    default_unit: Mapped[str] = mapped_column(String(50), nullable=False, default="g")

    recipe_associations: Mapped[List["RecipeIngredient"]] = relationship(
        "RecipeIngredient", back_populates="ingredient", cascade="all, delete-orphan"
    )


class Recipe(Base):
    __tablename__ = "recipes"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    title: Mapped[str] = mapped_column(String(255), index=True, nullable=False)
    instructions: Mapped[Optional[str]] = mapped_column(Text, nullable=True)

    prep_time: Mapped[int] = mapped_column(Integer, nullable=False, default=0)  # in minutes
    cook_time: Mapped[int] = mapped_column(Integer, nullable=False, default=0)  # in minutes
    servings: Mapped[int] = mapped_column(Integer, nullable=False, default=1)

    # Core macros (calculated/cached overall value per serving)
    calories: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    protein: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False, default=0)  # grams per serving
    carbs: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False, default=0)    # grams per serving
    fat: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False, default=0)      # grams per serving

    cost_per_serving: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False, default=0)
    image_url: Mapped[Optional[str]] = mapped_column(String(1024), nullable=True)
    rating: Mapped[Optional[Decimal]] = mapped_column(Numeric(3, 2), nullable=True)  # rating out of 5 stars

    # Allergen/diet tags (e.g. ["egg", "gluten", "dairy"]) used by MealPlanGenerator
    # to exclude recipes that conflict with a user's Profile.dietary_restrictions.
    tags: Mapped[List[str]] = mapped_column(JSON, nullable=False, default=list)

    # NULL for built-in/seeded library recipes (not user-owned, not editable/deletable
    # via the API). Set to the creator's user id for user-submitted recipes; only that
    # user may update or delete it.
    created_by_user_id: Mapped[Optional[int]] = mapped_column(
        Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )

    ingredient_associations: Mapped[List["RecipeIngredient"]] = relationship(
        "RecipeIngredient", back_populates="recipe", cascade="all, delete-orphan"
    )
