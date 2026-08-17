"""
Pydantic schemas for MealPlan and MealPlanEntry validation.
"""
from typing import List
from pydantic import BaseModel, Field, ConfigDict
from datetime import date
from decimal import Decimal
from backend.app.schemas.recipe import RecipeResponse


class MealPlanEntryBase(BaseModel):
    recipe_id: int
    day_of_week: int = Field(..., ge=0, le=6, description="0 is Monday, 6 is Sunday")
    meal_type: str = Field(..., min_length=1, max_length=50, description="e.g., breakfast, lunch, dinner, snack")


class MealPlanEntryCreate(MealPlanEntryBase):
    pass


class MealPlanEntryUpdate(BaseModel):
    recipe_id: int = Field(..., description="ID of the replacement recipe from the recipe bank")



class MealPlanEntryResponse(MealPlanEntryBase):
    id: int
    meal_plan_id: int
    recipe: RecipeResponse

    model_config = ConfigDict(from_attributes=True)


class MealPlanBase(BaseModel):
    start_date: date
    end_date: date
    total_cost: Decimal = Field(Decimal("0.00"), ge=0)


class MealPlanCreate(MealPlanBase):
    entries: List[MealPlanEntryCreate] = Field(default_factory=list)


class MealPlanResponse(MealPlanBase):
    id: int
    user_id: int
    entries: List[MealPlanEntryResponse]

    model_config = ConfigDict(from_attributes=True)
