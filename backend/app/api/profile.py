"""
Endpoints for managing the user's profile, containing budget, goals, restrictions, and preferences.
"""
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select

from backend.app.api.deps import get_current_user
from backend.app.core.database import get_async_session
from backend.app.models.profile import Profile
from backend.app.models.user import User
from backend.app.schemas.profile import ProfileCreate, ProfileUpdate, ProfileResponse

router = APIRouter(prefix="/profile", tags=["profile"])


@router.get("", response_model=ProfileResponse)
async def get_profile(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_async_session)
) -> ProfileResponse:
    """Retrieve the current user's profile."""
    result = await db.execute(select(Profile).where(Profile.user_id == current_user.id))
    profile = result.scalars().first()
    if not profile:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Profile not found for this user."
        )
    return profile


@router.post("", response_model=ProfileResponse, status_code=status.HTTP_201_CREATED)
async def create_profile(
    profile_in: ProfileCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_async_session)
) -> ProfileResponse:
    """Create a new profile for the current user."""
    # Check if user already has a profile
    result = await db.execute(select(Profile).where(Profile.user_id == current_user.id))
    existing_profile = result.scalars().first()
    if existing_profile:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="A profile already exists for this user."
        )

    db_profile = Profile(
        user_id=current_user.id,
        weekly_budget=profile_in.weekly_budget,
        calorie_target=profile_in.calorie_target,
        protein_target=profile_in.protein_target,
        carb_target=profile_in.carb_target,
        fat_target=profile_in.fat_target,
        dietary_restrictions=profile_in.dietary_restrictions,
        kitchen_equipment=profile_in.kitchen_equipment,
        meal_preferences=profile_in.meal_preferences,
        health_goal=profile_in.health_goal,
    )

    db.add(db_profile)
    await db.commit()
    await db.refresh(db_profile)
    return db_profile


@router.put("", response_model=ProfileResponse)
async def update_profile(
    profile_in: ProfileUpdate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_async_session)
) -> ProfileResponse:
    """Update the current user's profile settings."""
    result = await db.execute(select(Profile).where(Profile.user_id == current_user.id))
    profile = result.scalars().first()
    if not profile:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Profile not found."
        )

    # Update only fields that were sent in request
    update_data = profile_in.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(profile, field, value)

    db.add(profile)
    await db.commit()
    await db.refresh(profile)
    return profile
