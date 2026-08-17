"""
Endpoints for managing the recipe library and ingredients.
"""
from typing import List, Optional, Sequence
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select
from sqlalchemy.orm import selectinload
from sqlalchemy import delete
from sqlalchemy.exc import IntegrityError

from backend.app.api.deps import get_current_user
from backend.app.core.database import get_async_session
from backend.app.models.recipe import Recipe, RecipeIngredient, Ingredient
from backend.app.models.user import User
from backend.app.schemas.recipe import (
    RecipeCreate, RecipeResponse,
    IngredientCreate, IngredientResponse,
)

router = APIRouter(prefix="/recipes", tags=["recipes"])
ingredients_router = APIRouter(prefix="/ingredients", tags=["ingredients"])


# ──────────────────────────────────────────────
# Ingredient endpoints
# ──────────────────────────────────────────────

@ingredients_router.get("", response_model=List[IngredientResponse])
async def list_ingredients(
    search: Optional[str] = None,
    limit: int = Query(20, ge=1, le=100),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_async_session),
) -> Sequence[Ingredient]:
    """Search or list all ingredients (used for autocomplete in recipe creator)."""
    query = select(Ingredient)
    if search:
        query = query.where(Ingredient.name.ilike(f"%{search}%"))
    query = query.order_by(Ingredient.name).limit(limit)
    result = await db.execute(query)
    return result.scalars().all()


@ingredients_router.post("", response_model=IngredientResponse, status_code=status.HTTP_201_CREATED)
async def create_ingredient(
    ingredient_in: IngredientCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_async_session),
) -> Ingredient:
    """Create a new ingredient. Returns existing ingredient if name already exists."""
    result = await db.execute(
        select(Ingredient).where(Ingredient.name.ilike(ingredient_in.name))
    )
    existing = result.scalars().first()
    if existing:
        return existing

    db_ingredient = Ingredient(
        name=ingredient_in.name,
        calories_per_unit=ingredient_in.calories_per_unit,
        protein_per_unit=ingredient_in.protein_per_unit,
        carbs_per_unit=ingredient_in.carbs_per_unit,
        fat_per_unit=ingredient_in.fat_per_unit,
        estimated_price_per_unit=ingredient_in.estimated_price_per_unit,
        default_unit=ingredient_in.default_unit,
    )
    db.add(db_ingredient)
    await db.commit()
    await db.refresh(db_ingredient)
    return db_ingredient


# ──────────────────────────────────────────────
# Recipe endpoints
# ──────────────────────────────────────────────

@router.get("", response_model=List[RecipeResponse])
async def list_recipes(
    skip: int = Query(0, ge=0),
    limit: int = Query(100, ge=1, le=200),
    search: Optional[str] = None,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_async_session),
) -> Sequence[Recipe]:
    """Retrieve recipes with optional search filtering and pagination."""
    query = select(Recipe).options(
        selectinload(Recipe.ingredient_associations).selectinload(RecipeIngredient.ingredient)
    )
    if search:
        query = query.where(Recipe.title.ilike(f"%{search}%"))
    query = query.order_by(Recipe.id.desc()).offset(skip).limit(limit)
    result = await db.execute(query)
    return result.scalars().all()


@router.get("/{recipe_id}", response_model=RecipeResponse)
async def get_recipe(
    recipe_id: int,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_async_session),
) -> Recipe:
    """Retrieve a specific recipe by ID."""
    query = select(Recipe).where(Recipe.id == recipe_id).options(
        selectinload(Recipe.ingredient_associations).selectinload(RecipeIngredient.ingredient)
    )
    result = await db.execute(query)
    recipe = result.scalars().first()
    if not recipe:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Recipe not found.")
    return recipe


@router.post("", response_model=RecipeResponse, status_code=status.HTTP_201_CREATED)
async def create_recipe(
    recipe_in: RecipeCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_async_session),
) -> Recipe:
    """Create a new recipe along with its ingredient associations."""
    db_recipe = Recipe(
        title=recipe_in.title,
        instructions=recipe_in.instructions,
        prep_time=recipe_in.prep_time,
        cook_time=recipe_in.cook_time,
        servings=recipe_in.servings,
        calories=recipe_in.calories,
        protein=recipe_in.protein,
        carbs=recipe_in.carbs,
        fat=recipe_in.fat,
        cost_per_serving=recipe_in.cost_per_serving,
        image_url=recipe_in.image_url,
        rating=recipe_in.rating,
        tags=recipe_in.tags,
        created_by_user_id=current_user.id,
    )
    db.add(db_recipe)
    await db.flush()  # Populate db_recipe.id before associations

    for ing_association in recipe_in.ingredients:
        assoc = RecipeIngredient(
            recipe_id=db_recipe.id,
            ingredient_id=ing_association.ingredient_id,
            quantity=ing_association.quantity,
            unit=ing_association.unit,
        )
        db.add(assoc)

    await db.commit()

    # Reload with relationships for response
    query = select(Recipe).where(Recipe.id == db_recipe.id).options(
        selectinload(Recipe.ingredient_associations).selectinload(RecipeIngredient.ingredient)
    )
    result = await db.execute(query)
    return result.scalars().first()


@router.put("/{recipe_id}", response_model=RecipeResponse)
async def update_recipe(
    recipe_id: int,
    recipe_in: RecipeCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_async_session),
) -> Recipe:
    """Update an existing recipe and its ingredient associations."""
    query = select(Recipe).where(Recipe.id == recipe_id).options(
        selectinload(Recipe.ingredient_associations)
    )
    result = await db.execute(query)
    recipe = result.scalars().first()
    if not recipe:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Recipe not found.")
    if recipe.created_by_user_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You can only edit recipes you created.",
        )

    # Update basic fields
    recipe.title = recipe_in.title
    recipe.instructions = recipe_in.instructions
    recipe.prep_time = recipe_in.prep_time
    recipe.cook_time = recipe_in.cook_time
    recipe.servings = recipe_in.servings
    recipe.calories = recipe_in.calories
    recipe.protein = recipe_in.protein
    recipe.carbs = recipe_in.carbs
    recipe.fat = recipe_in.fat
    recipe.cost_per_serving = recipe_in.cost_per_serving
    recipe.image_url = recipe_in.image_url
    recipe.rating = recipe_in.rating
    recipe.tags = recipe_in.tags

    # Delete existing associations and recreate
    await db.execute(delete(RecipeIngredient).where(RecipeIngredient.recipe_id == recipe_id))

    for ing_assoc in recipe_in.ingredients:
        assoc = RecipeIngredient(
            recipe_id=recipe_id,
            ingredient_id=ing_assoc.ingredient_id,
            quantity=ing_assoc.quantity,
            unit=ing_assoc.unit,
        )
        db.add(assoc)

    await db.commit()

    # Reload with full relationship options
    reload_query = select(Recipe).where(Recipe.id == recipe_id).options(
        selectinload(Recipe.ingredient_associations).selectinload(RecipeIngredient.ingredient)
    )
    res = await db.execute(reload_query)
    return res.scalars().first()


@router.delete("/{recipe_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_recipe(
    recipe_id: int,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_async_session),
) -> None:
    """Delete a recipe by ID."""
    result = await db.execute(select(Recipe).where(Recipe.id == recipe_id))
    recipe = result.scalars().first()
    if not recipe:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Recipe not found.")
    if recipe.created_by_user_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You can only delete recipes you created.",
        )

    await db.delete(recipe)
    try:
        await db.commit()
    except IntegrityError:
        await db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="This recipe is still used in an existing meal plan and can't be deleted. "
                   "Remove it from your meal plans first.",
        )

