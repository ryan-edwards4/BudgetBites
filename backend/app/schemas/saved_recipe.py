"""
Pydantic schemas for SavedRecipe creation, update, and response validation.
"""
from typing import Optional
from pydantic import BaseModel, Field, ConfigDict
from datetime import datetime
from decimal import Decimal
from backend.app.schemas.recipe import RecipeResponse


class SavedRecipeCreate(BaseModel):
    personal_notes: str = Field("", max_length=5000)
    personal_rating: Optional[Decimal] = Field(None, ge=0, le=5)


class SavedRecipeUpdate(BaseModel):
    personal_notes: Optional[str] = Field(None, max_length=5000)
    personal_rating: Optional[Decimal] = Field(None, ge=0, le=5)


class SavedRecipeResponse(BaseModel):
    id: int
    user_id: int
    recipe_id: int
    personal_notes: str
    personal_rating: Optional[Decimal]
    created_at: datetime
    recipe: RecipeResponse

    model_config = ConfigDict(from_attributes=True)
