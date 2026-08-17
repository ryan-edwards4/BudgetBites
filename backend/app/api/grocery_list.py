"""
Endpoints for managing grocery lists.
"""
from typing import List, Sequence, Any
from collections import defaultdict
from decimal import Decimal
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select
from sqlalchemy.orm import selectinload
from sqlalchemy import delete

from backend.app.api.deps import get_current_user
from backend.app.core.database import get_async_session
from backend.app.models.grocery_list import GroceryList, GroceryListItem
from backend.app.models.meal_plan import MealPlan, MealPlanEntry
from backend.app.models.recipe import Recipe, RecipeIngredient, Ingredient
from backend.app.models.user import User
from backend.app.schemas.grocery_list import GroceryListResponse, GroceryListItemUpdate

router = APIRouter(prefix="/grocery-lists", tags=["grocery-lists"])


@router.post("/generate/{meal_plan_id}", response_model=GroceryListResponse, status_code=status.HTTP_201_CREATED)
async def generate_grocery_list(
    meal_plan_id: int,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_async_session)
) -> GroceryList:
    """Generate a grocery list from a user's meal plan, aggregating identical ingredients."""
    # 1. Fetch and verify the meal plan belongs to the user
    meal_plan_query = select(MealPlan).where(
        MealPlan.id == meal_plan_id,
        MealPlan.user_id == current_user.id
    ).options(
        selectinload(MealPlan.entries)
        .selectinload(MealPlanEntry.recipe)
        .selectinload(Recipe.ingredient_associations)
        .selectinload(RecipeIngredient.ingredient)
    )
    result = await db.execute(meal_plan_query)
    meal_plan = result.scalars().first()
    if not meal_plan:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Meal plan not found or access denied."
        )

    # 2. Delete any existing grocery list for this meal plan to avoid duplicates
    await db.execute(
        delete(GroceryList).where(
            GroceryList.user_id == current_user.id,
            GroceryList.meal_plan_id == meal_plan_id
        )
    )

    # 3. Create the parent GroceryList
    db_grocery_list = GroceryList(
        user_id=current_user.id,
        meal_plan_id=meal_plan_id
    )
    db.add(db_grocery_list)
    await db.flush()  # Populates db_grocery_list.id

    # ── Helper: convert a raw total quantity + unit into a shopper-friendly label ──
    LIQUID_UNITS  = {"ml", "milliliter", "milliliters", "millilitre", "millilitres", "l", "liter", "liters", "litre", "litres", "fl oz", "cup", "cups"}
    WEIGHT_UNITS  = {"g", "gram", "grams", "kg", "kilogram", "kilograms", "oz", "ounce", "ounces", "lb", "lbs", "pound", "pounds"}
    COUNT_UNITS   = {"piece", "pieces", "whole", "item", "items", "large", "medium", "small", "cloves", "clove", "slices", "slice"}

    def friendly_qty(total_qty: float, unit: str, ing_name: str) -> tuple[str, str]:
        """Return (display_quantity, display_unit) in shopper-friendly terms."""
        u = (unit or "").strip().lower()
        name = ing_name.lower()

        # ── Liquid condiments/sauces → "1 bottle" ──
        if u in LIQUID_UNITS or any(w in name for w in ("sauce", "oil", "vinegar", "broth", "stock", "milk", "cream", "juice")):
            return "1", "bottle"

        # ── Canned goods → "1 can" ──
        if "canned" in name or "can of" in name or name.startswith("can "):
            return "1", "can"

        # ── Dried spices/seasoning → "1 jar" ──
        if any(w in name for w in ("spice", "seasoning", "powder", "salt", "pepper", "cumin", "paprika",
                                   "oregano", "thyme", "garlic powder", "onion powder", "chili powder",
                                   "cinnamon", "italian seasoning")):
            return "1", "jar"

        # ── Grains / pasta / rice / oats → "1 bag" ──
        if any(w in name for w in ("rice", "pasta", "oats", "oatmeal", "spaghetti", "flour", "sugar", "lentil", "bean", "chickpea", "granola")):
            return "1", "bag"

        # ── Weights: convert grams to something readable ──
        if u in ("g", "gram", "grams"):
            if total_qty < 50:
                return "a handful of", ""
            elif total_qty < 200:
                return f"{round(total_qty / 100) or 1}", "small pack"
            else:
                return "1", "pack"

        if u in ("kg", "kilogram", "kilograms"):
            return f"{total_qty:.1f}".rstrip("0").rstrip("."), "kg"

        if u in ("lb", "lbs", "pound", "pounds"):
            qty = round(total_qty * 2) / 2  # nearest 0.5 lb
            return f"{qty:g}", "lb"

        # ── Count-based: pieces, cloves, slices, etc. ──
        if u in COUNT_UNITS:
            qty = max(1, round(total_qty))
            return str(qty), unit.rstrip("s") if qty == 1 else unit  # e.g. "1 clove", "3 cloves"

        # ── Default: just round sensibly ──
        if total_qty < 1:
            return "1", unit
        elif total_qty == int(total_qty):
            return str(int(total_qty)), unit
        else:
            return f"{total_qty:.1f}", unit

    # 4. Aggregate ingredients across all recipes — merge by ingredient_id ONLY
    #    (same ingredient in multiple recipes → one line item)
    aggregated_qty:   dict[int, float]  = defaultdict(float)
    aggregated_units: dict[int, str]    = {}
    ingredients_cache: dict[int, Any] = {}

    for entry in meal_plan.entries:
        recipe = entry.recipe
        for assoc in recipe.ingredient_associations:
            ing = assoc.ingredient
            aggregated_qty[ing.id]   += float(assoc.quantity)
            # Keep first unit seen for this ingredient as reference
            if ing.id not in aggregated_units:
                aggregated_units[ing.id] = assoc.unit or ""
            ingredients_cache[ing.id] = ing

    # 5. Save the consolidated items with friendly display quantities
    for ing_id, total_qty in aggregated_qty.items():
        ing  = ingredients_cache[ing_id]
        unit = aggregated_units[ing_id]

        disp_qty, disp_unit = friendly_qty(total_qty, unit, ing.name)

        # Estimated price: use raw total_qty × price_per_unit (actual usage cost)
        estimated_price = None
        if ing.estimated_price_per_unit is not None:
            estimated_price = Decimal(str(ing.estimated_price_per_unit)) * Decimal(str(total_qty))

        db_item = GroceryListItem(
            grocery_list_id=db_grocery_list.id,
            ingredient_id=ing_id,
            quantity=Decimal(str(total_qty)),
            unit=f"{disp_qty} {disp_unit}".strip(),   # store the friendly label as unit
            is_checked=False,
            estimated_price=estimated_price,
        )
        db.add(db_item)

    await db.commit()

    # 6. Return fully populated list
    query = select(GroceryList).where(GroceryList.id == db_grocery_list.id).options(
        selectinload(GroceryList.items).selectinload(GroceryListItem.ingredient)
    )
    result = await db.execute(query)
    return result.scalars().first()


@router.get("", response_model=List[GroceryListResponse])
async def list_grocery_lists(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_async_session)
) -> Sequence[GroceryList]:
    """Retrieve all grocery lists for the current user with source attribution."""
    query = select(GroceryList).where(GroceryList.user_id == current_user.id).order_by(
        GroceryList.created_at.desc()
    ).options(
        selectinload(GroceryList.items).selectinload(GroceryListItem.ingredient),
        selectinload(GroceryList.recipe),
    )
    result = await db.execute(query)
    lists = result.scalars().all()
    # Enrich with source_recipe_title by injecting attribute before serialization
    for gl in lists:
        gl.source_recipe_title = gl.recipe.title if gl.recipe else None
    return lists



@router.get("/{grocery_list_id}", response_model=GroceryListResponse)
async def get_grocery_list(
    grocery_list_id: int,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_async_session)
) -> GroceryList:
    """Retrieve a specific grocery list by ID for the current user."""
    query = select(GroceryList).where(
        GroceryList.id == grocery_list_id,
        GroceryList.user_id == current_user.id
    ).options(
        selectinload(GroceryList.items).selectinload(GroceryListItem.ingredient)
    )
    result = await db.execute(query)
    grocery_list = result.scalars().first()
    if not grocery_list:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Grocery list not found."
        )
    return grocery_list


@router.put("/items/{item_id}", response_model=GroceryListResponse)
async def update_grocery_list_item(
    item_id: int,
    item_in: GroceryListItemUpdate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_async_session)
) -> GroceryList:
    """Toggle acquired status or update details of a grocery list item."""
    # Find the item and verify owner access
    query = select(GroceryListItem).join(GroceryList).where(
        GroceryListItem.id == item_id,
        GroceryList.user_id == current_user.id
    )
    result = await db.execute(query)
    item = result.scalars().first()
    if not item:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Grocery list item not found or access denied."
        )

    # Save list ID to reload parent list later
    list_id = item.grocery_list_id

    # Apply updates
    update_data = item_in.model_dump(exclude_unset=True)
    if "is_checked" in update_data:
        item.is_checked = update_data["is_checked"]
    if "quantity" in update_data:
        item.quantity = update_data["quantity"]
    if "unit" in update_data:
        item.unit = update_data["unit"]

    db.add(item)
    await db.commit()

    # Load parent list with all elements to return standard schema response
    list_query = select(GroceryList).where(GroceryList.id == list_id).options(
        selectinload(GroceryList.items).selectinload(GroceryListItem.ingredient)
    )
    list_res = await db.execute(list_query)
    return list_res.scalars().first()


@router.post("/from-recipe/{recipe_id}", response_model=GroceryListResponse, status_code=status.HTTP_201_CREATED)
async def create_grocery_list_from_recipe(
    recipe_id: int,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_async_session),
) -> GroceryList:
    """Create a new grocery list from a recipe's ingredients, tagged with the recipe as source."""
    from backend.app.models.recipe import Recipe, RecipeIngredient, Ingredient

    # Load recipe with ingredients
    query = select(Recipe).where(Recipe.id == recipe_id).options(
        selectinload(Recipe.ingredient_associations).selectinload(RecipeIngredient.ingredient)
    )
    result = await db.execute(query)
    recipe = result.scalars().first()
    if not recipe:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Recipe not found.")

    # Create grocery list linked to no meal plan (standalone recipe list)
    db_grocery_list = GroceryList(
        user_id=current_user.id,
        meal_plan_id=None,
        recipe_id=recipe_id,
    )
    db.add(db_grocery_list)
    await db.flush()

    for assoc in recipe.ingredient_associations:
        ing = assoc.ingredient
        estimated_price = None
        if ing.estimated_price_per_unit is not None:
            from decimal import Decimal
            estimated_price = Decimal(str(ing.estimated_price_per_unit)) * Decimal(str(assoc.quantity))

        db_item = GroceryListItem(
            grocery_list_id=db_grocery_list.id,
            ingredient_id=ing.id,
            quantity=assoc.quantity,
            unit=assoc.unit,
            is_checked=False,
            estimated_price=estimated_price,
        )
        db.add(db_item)

    await db.commit()

    # Return fully populated list
    reload_query = select(GroceryList).where(GroceryList.id == db_grocery_list.id).options(
        selectinload(GroceryList.items).selectinload(GroceryListItem.ingredient),
        selectinload(GroceryList.recipe),
    )
    result = await db.execute(reload_query)
    list_obj = result.scalars().first()
    if list_obj:
        list_obj.source_recipe_title = list_obj.recipe.title if list_obj.recipe else recipe.title
    return list_obj


@router.get("/ingredient-detail/{ingredient_id}")
async def get_ingredient_detail(
    ingredient_id: int,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_async_session),
):
    """Return full ingredient data plus the list of recipes that use it."""
    # Get the ingredient
    ing_result = await db.execute(select(Ingredient).where(Ingredient.id == ingredient_id))
    ingredient = ing_result.scalars().first()
    if not ingredient:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Ingredient not found.")

    # Find all recipes that use this ingredient
    recipe_query = (
        select(Recipe.id, Recipe.title)
        .join(RecipeIngredient, RecipeIngredient.recipe_id == Recipe.id)
        .where(RecipeIngredient.ingredient_id == ingredient_id)
        .distinct()
    )
    recipe_result = await db.execute(recipe_query)
    recipe_rows = recipe_result.all()

    return {
        "id": ingredient.id,
        "name": ingredient.name,
        "calories_per_unit": float(ingredient.calories_per_unit) if ingredient.calories_per_unit is not None else None,
        "protein_per_unit": float(ingredient.protein_per_unit) if ingredient.protein_per_unit is not None else None,
        "carbs_per_unit": float(ingredient.carbs_per_unit) if ingredient.carbs_per_unit is not None else None,
        "fat_per_unit": float(ingredient.fat_per_unit) if ingredient.fat_per_unit is not None else None,
        "estimated_price_per_unit": float(ingredient.estimated_price_per_unit) if ingredient.estimated_price_per_unit is not None else None,
        "default_unit": ingredient.default_unit,
        "recipes": [{"id": r.id, "title": r.title} for r in recipe_rows],
    }


@router.delete("/{grocery_list_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_grocery_list(
    grocery_list_id: int,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_async_session),
) -> None:
    """Delete an entire grocery list."""
    result = await db.execute(
        select(GroceryList).where(
            GroceryList.id == grocery_list_id,
            GroceryList.user_id == current_user.id,
        )
    )
    gl = result.scalars().first()
    if not gl:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Grocery list not found.")
    await db.delete(gl)
    await db.commit()


@router.delete("/items/{item_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_grocery_list_item(
    item_id: int,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_async_session),
) -> None:
    """Delete a single item from a grocery list."""
    query = select(GroceryListItem).join(GroceryList).where(
        GroceryListItem.id == item_id,
        GroceryList.user_id == current_user.id,
    )
    result = await db.execute(query)
    item = result.scalars().first()
    if not item:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Item not found.")
    await db.delete(item)
    await db.commit()


@router.delete("/{grocery_list_id}/checked", status_code=status.HTTP_204_NO_CONTENT)
async def clear_checked_items(
    grocery_list_id: int,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_async_session),
) -> None:
    """Remove all checked items from a grocery list."""
    # Verify ownership
    gl_result = await db.execute(
        select(GroceryList).where(
            GroceryList.id == grocery_list_id,
            GroceryList.user_id == current_user.id,
        )
    )
    if not gl_result.scalars().first():
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Grocery list not found.")

    await db.execute(
        delete(GroceryListItem).where(
            GroceryListItem.grocery_list_id == grocery_list_id,
            GroceryListItem.is_checked == True,
        )
    )
    await db.commit()
