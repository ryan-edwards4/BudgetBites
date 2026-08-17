"""
Pydantic schemas for GroceryList and GroceryListItem validation.
"""
from typing import List, Optional
from pydantic import BaseModel, Field, ConfigDict
from datetime import datetime
from decimal import Decimal
from backend.app.schemas.recipe import IngredientResponse


class GroceryListItemBase(BaseModel):
    ingredient_id: int
    quantity: Decimal = Field(..., gt=0)
    unit: str = Field(..., min_length=1, max_length=50)
    is_checked: bool = False
    estimated_price: Optional[Decimal] = Field(None, ge=0)


class GroceryListItemCreate(GroceryListItemBase):
    pass


class GroceryListItemUpdate(BaseModel):
    is_checked: Optional[bool] = None
    quantity: Optional[Decimal] = Field(None, gt=0)
    unit: Optional[str] = Field(None, min_length=1, max_length=50)


class GroceryListItemResponse(GroceryListItemBase):
    id: int
    grocery_list_id: int
    ingredient: IngredientResponse

    model_config = ConfigDict(from_attributes=True)


class GroceryListBase(BaseModel):
    meal_plan_id: Optional[int] = None
    recipe_id: Optional[int] = None


class GroceryListCreate(GroceryListBase):
    pass


class GroceryListResponse(GroceryListBase):
    id: int
    user_id: int
    created_at: datetime
    items: List[GroceryListItemResponse]
    source_recipe_title: Optional[str] = None

    model_config = ConfigDict(from_attributes=True)
