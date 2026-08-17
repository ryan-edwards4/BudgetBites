"""
Endpoints for managing a user's saved (bookmarked) recipes.
Each saved recipe includes the user's personal notes and rating.
"""
from typing import List, Sequence
from fastapi import APIRouter, Depends, HTTPException, status, Body
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select
from sqlalchemy.orm import selectinload

from backend.app.api.deps import get_current_user
from backend.app.core.database import get_async_session
from backend.app.models.saved_recipe import SavedRecipe
from backend.app.models.recipe import Recipe, RecipeIngredient
from backend.app.models.user import User
from backend.app.schemas.saved_recipe import (
    SavedRecipeCreate,
    SavedRecipeUpdate,
    SavedRecipeResponse,
)

router = APIRouter(prefix="/saved-recipes", tags=["saved-recipes"])


@router.get("", response_model=List[SavedRecipeResponse])
async def list_saved_recipes(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_async_session),
) -> Sequence[SavedRecipe]:
    """List all recipes saved by the current user."""
    query = (
        select(SavedRecipe)
        .where(SavedRecipe.user_id == current_user.id)
        .options(
            selectinload(SavedRecipe.recipe)
            .selectinload(Recipe.ingredient_associations)
            .selectinload(RecipeIngredient.ingredient)
        )
        .order_by(SavedRecipe.created_at.desc())
    )
    result = await db.execute(query)
    return result.scalars().all()


@router.post("/{recipe_id}", response_model=SavedRecipeResponse, status_code=status.HTTP_201_CREATED)
async def save_recipe(
    recipe_id: int,
    body: SavedRecipeCreate = Body(default_factory=lambda: SavedRecipeCreate(personal_notes="", personal_rating=None)),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_async_session),
) -> SavedRecipe:
    """Save a recipe to the user's personal collection."""
    # Check recipe exists
    recipe_res = await db.execute(select(Recipe).where(Recipe.id == recipe_id))
    if not recipe_res.scalars().first():
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Recipe not found.")

    # Check not already saved
    existing = await db.execute(
        select(SavedRecipe).where(
            SavedRecipe.user_id == current_user.id,
            SavedRecipe.recipe_id == recipe_id,
        )
    )
    if existing.scalars().first():
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Recipe is already saved.",
        )

    saved = SavedRecipe(
        user_id=current_user.id,
        recipe_id=recipe_id,
        personal_notes=body.personal_notes,
        personal_rating=body.personal_rating,
    )
    db.add(saved)
    await db.commit()

    # Reload with relationships
    reload = (
        select(SavedRecipe)
        .where(SavedRecipe.id == saved.id)
        .options(
            selectinload(SavedRecipe.recipe)
            .selectinload(Recipe.ingredient_associations)
            .selectinload(RecipeIngredient.ingredient)
        )
    )
    result = await db.execute(reload)
    return result.scalars().first()


@router.get("/{recipe_id}", response_model=SavedRecipeResponse)
async def get_saved_recipe(
    recipe_id: int,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_async_session),
) -> SavedRecipe:
    """Get a specific saved recipe by recipe ID."""
    query = (
        select(SavedRecipe)
        .where(
            SavedRecipe.user_id == current_user.id,
            SavedRecipe.recipe_id == recipe_id,
        )
        .options(
            selectinload(SavedRecipe.recipe)
            .selectinload(Recipe.ingredient_associations)
            .selectinload(RecipeIngredient.ingredient)
        )
    )
    result = await db.execute(query)
    saved = result.scalars().first()
    if not saved:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Saved recipe not found.")
    return saved


@router.put("/{recipe_id}", response_model=SavedRecipeResponse)
async def update_saved_recipe(
    recipe_id: int,
    body: SavedRecipeUpdate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_async_session),
) -> SavedRecipe:
    """Update personal notes or rating for a saved recipe."""
    result = await db.execute(
        select(SavedRecipe).where(
            SavedRecipe.user_id == current_user.id,
            SavedRecipe.recipe_id == recipe_id,
        )
    )
    saved = result.scalars().first()
    if not saved:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Saved recipe not found.")

    update_data = body.model_dump(exclude_unset=True)
    if "personal_notes" in update_data:
        saved.personal_notes = update_data["personal_notes"]
    if "personal_rating" in update_data:
        saved.personal_rating = update_data["personal_rating"]

    db.add(saved)
    await db.commit()

    reload = (
        select(SavedRecipe)
        .where(SavedRecipe.id == saved.id)
        .options(
            selectinload(SavedRecipe.recipe)
            .selectinload(Recipe.ingredient_associations)
            .selectinload(RecipeIngredient.ingredient)
        )
    )
    res = await db.execute(reload)
    return res.scalars().first()


@router.delete("/{recipe_id}", status_code=status.HTTP_204_NO_CONTENT)
async def unsave_recipe(
    recipe_id: int,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_async_session),
) -> None:
    """Remove a recipe from the user's saved collection."""
    result = await db.execute(
        select(SavedRecipe).where(
            SavedRecipe.user_id == current_user.id,
            SavedRecipe.recipe_id == recipe_id,
        )
    )
    saved = result.scalars().first()
    if not saved:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Saved recipe not found.")
    await db.delete(saved)
    await db.commit()
