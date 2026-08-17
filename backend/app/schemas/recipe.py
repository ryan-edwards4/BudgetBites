"""
Pydantic schemas for Ingredient and Recipe creation, update, and response validation.
"""
from typing import List, Optional
from pydantic import BaseModel, Field, ConfigDict
from decimal import Decimal


# --- Ingredient Schemas ---
class IngredientBase(BaseModel):
    name: str = Field(..., min_length=1, max_length=255)
    calories_per_unit: Optional[Decimal] = Field(None, ge=0)
    protein_per_unit: Optional[Decimal] = Field(None, ge=0)
    carbs_per_unit: Optional[Decimal] = Field(None, ge=0)
    fat_per_unit: Optional[Decimal] = Field(None, ge=0)
    estimated_price_per_unit: Optional[Decimal] = Field(None, ge=0)
    default_unit: str = Field("g", max_length=50)


class IngredientCreate(IngredientBase):
    pass


class IngredientResponse(IngredientBase):
    id: int

    model_config = ConfigDict(from_attributes=True)


# --- Recipe-Ingredient Association Schemas ---
class RecipeIngredientBase(BaseModel):
    ingredient_id: int
    quantity: Decimal = Field(..., gt=0)
    unit: str = Field(..., min_length=1, max_length=50)


class RecipeIngredientCreate(RecipeIngredientBase):
    pass


class RecipeIngredientResponse(RecipeIngredientBase):
    ingredient: IngredientResponse

    model_config = ConfigDict(from_attributes=True)


# --- Recipe Schemas ---
class RecipeBase(BaseModel):
    title: str = Field(..., min_length=1, max_length=255)
    instructions: Optional[str] = None
    prep_time: int = Field(0, ge=0)
    cook_time: int = Field(0, ge=0)
    servings: int = Field(1, ge=1)
    
    calories: int = Field(0, ge=0)
    protein: Decimal = Field(Decimal("0.00"), ge=0)
    carbs: Decimal = Field(Decimal("0.00"), ge=0)
    fat: Decimal = Field(Decimal("0.00"), ge=0)
    
    cost_per_serving: Decimal = Field(Decimal("0.00"), ge=0)
    image_url: Optional[str] = Field(None, max_length=1024)
    rating: Optional[Decimal] = Field(None, ge=0, le=5, description="Recipe rating out of 5 stars")
    tags: List[str] = Field(
        default_factory=list,
        description="Allergen/diet tags (e.g. 'egg', 'gluten', 'dairy', 'peanut', 'soy', 'fish') "
                     "used to exclude this recipe for users with matching dietary restrictions.",
    )



class RecipeCreate(RecipeBase):
    ingredients: List[RecipeIngredientCreate] = Field(default_factory=list)


class RecipeResponse(RecipeBase):
    id: int
    created_by_user_id: Optional[int] = None
    ingredient_associations: List[RecipeIngredientResponse]

    model_config = ConfigDict(from_attributes=True)
