"""
Endpoints for user authentication including registration (signup) and login.
"""
from fastapi import APIRouter, Depends, HTTPException, Request, status
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select

from backend.app.core.database import get_async_session
from backend.app.core.security import get_password_hash, verify_password, create_access_token
from backend.app.core.limiter import limiter
from backend.app.api.deps import get_current_user
from backend.app.models.user import User
from backend.app.models.profile import Profile
from backend.app.schemas.user import UserCreate, UserResponse, Token

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post("/signup", response_model=Token, status_code=status.HTTP_201_CREATED)
@limiter.limit("5/minute")
async def signup(request: Request, user_in: UserCreate, db: AsyncSession = Depends(get_async_session)):
    """Register a new user account, create default profile, and return JWT."""
    # Check if user already exists
    result = await db.execute(select(User).filter(User.email == user_in.email))
    existing_user = result.scalars().first()
    if existing_user:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="A user with this email already exists"
        )
        
    # Hash password and create User instance
    hashed_password = get_password_hash(user_in.password)
    new_user = User(email=user_in.email, hashed_password=hashed_password)
    
    db.add(new_user)
    await db.commit()
    await db.refresh(new_user)
    
    # Create default profile for the new user
    default_profile = Profile(
        user_id=new_user.id,
        weekly_budget=150.00,
        calorie_target=2000,
        protein_target=120,
        carb_target=200,
        fat_target=70,
        dietary_restrictions={"allergies": [], "diets": []},
        kitchen_equipment=["oven", "stove"],
        meal_preferences=["Breakfast", "Lunch", "Dinner"],
        health_goal=None
    )
    db.add(default_profile)
    await db.commit()
    
    # Return JWT directly so frontend doesn't need a separate login call
    access_token = create_access_token(subject=new_user.id, token_version=new_user.token_version)
    return {"access_token": access_token, "token_type": "bearer"}


@router.post("/login", response_model=Token)
@limiter.limit("10/minute")
async def login(
    request: Request,
    form_data: OAuth2PasswordRequestForm = Depends(),
    db: AsyncSession = Depends(get_async_session)
):
    """Authenticate user credentials and return a JWT access token."""
    # Retrieve user
    result = await db.execute(select(User).filter(User.email == form_data.username))
    user = result.scalars().first()
    if not user or not verify_password(form_data.password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect email or password",
            headers={"WWW-Authenticate": "Bearer"},
        )
    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="User account is deactivated",
        )
        
    # Generate access token
    access_token = create_access_token(subject=user.id, token_version=user.token_version)
    return {"access_token": access_token, "token_type": "bearer"}


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
async def logout(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_async_session),
) -> None:
    """Revoke every access token previously issued to the current user.

    Unlike simply discarding the token client-side, this bumps
    User.token_version so the token this request itself used — and any
    other still-valid token for this account — is rejected by
    get_current_user on its very next use.
    """
    current_user.token_version += 1
    db.add(current_user)
    await db.commit()
