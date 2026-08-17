"""
Pydantic schemas for Profile creation, update, and response validation.
"""
from typing import List, Optional, Dict, Any
from pydantic import BaseModel, Field, ConfigDict
from decimal import Decimal


class ProfileBase(BaseModel):
    weekly_budget: Decimal = Field(..., gt=Decimal("0"), max_digits=10, decimal_places=2)
    calorie_target: Optional[int] = Field(None, ge=0)
    protein_target: Optional[int] = Field(None, ge=0)
    carb_target: Optional[int] = Field(None, ge=0)
    fat_target: Optional[int] = Field(None, ge=0)
    health_goal: Optional[str] = Field(None, max_length=255)
    dietary_restrictions: Dict[str, Any] = Field(default_factory=dict)
    kitchen_equipment: List[str] = Field(default_factory=list)
    meal_preferences: List[str] = Field(default_factory=lambda: ["Breakfast", "Lunch", "Dinner"])


class ProfileCreate(ProfileBase):
    pass


class ProfileUpdate(BaseModel):
    weekly_budget: Optional[Decimal] = Field(None, gt=Decimal("0"), max_digits=10, decimal_places=2)
    calorie_target: Optional[int] = Field(None, ge=0)
    protein_target: Optional[int] = Field(None, ge=0)
    carb_target: Optional[int] = Field(None, ge=0)
    fat_target: Optional[int] = Field(None, ge=0)
    health_goal: Optional[str] = Field(None, max_length=255)
    dietary_restrictions: Optional[Dict[str, Any]] = None
    kitchen_equipment: Optional[List[str]] = None
    meal_preferences: Optional[List[str]] = None


class ProfileResponse(ProfileBase):
    id: int
    user_id: int

    model_config = ConfigDict(from_attributes=True)
