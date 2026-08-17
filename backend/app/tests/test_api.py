"""
Integration tests for the Step 3 API endpoints.
Uses FastAPI TestClient for HTTP calls and a raw synchronous psycopg2
connection for DB setup/teardown to avoid asyncpg event loop conflicts.
"""
import sys
import os
# Ensure project root is in sys.path regardless of execution CWD
PROJECT_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", ".."))
if PROJECT_ROOT not in sys.path:
    sys.path.insert(0, PROJECT_ROOT)

import re
import json
import pytest
import psycopg2
from fastapi.testclient import TestClient

from backend.app.main import app
from backend.app.core.config import settings

# ─── Database helper (synchronous only to avoid event loop conflicts) ─────────

def _sync_db():
    """Return a psycopg2 connection derived from the async DATABASE_URL.
    
    The async URL uses postgresql+asyncpg://... but psycopg2 needs
    postgresql://... so we strip the +asyncpg driver suffix.
    """
    sync_url = re.sub(r"postgresql\+asyncpg", "postgresql", settings.DATABASE_URL)
    return psycopg2.connect(sync_url)


def _delete_user(email: str):
    """Delete a test user synchronously (cascades to profile, plans, etc.)."""
    conn = _sync_db()
    conn.autocommit = True
    try:
        with conn.cursor() as cur:
            cur.execute("DELETE FROM users WHERE email = %s", (email,))
    finally:
        conn.close()


def _delete_recipes(recipe_ids: list):
    """Delete test recipes synchronously.

    meal_plan_entries.recipe_id is ON DELETE RESTRICT (a recipe still used by
    a meal plan can't be deleted out from under it), so any test meal-plan
    entries referencing these recipes must be cleared first.
    """
    if not recipe_ids:
        return
    conn = _sync_db()
    conn.autocommit = True
    try:
        with conn.cursor() as cur:
            cur.execute(
                "DELETE FROM meal_plan_entries WHERE recipe_id = ANY(%s)",
                (recipe_ids,)
            )
            cur.execute(
                "DELETE FROM recipes WHERE id = ANY(%s)",
                (recipe_ids,)
            )
    finally:
        conn.close()


def _create_profile(user_id: int):
    """Insert or reset *user_id*'s profile to a known set of values.

    Uses UPSERT (not ON CONFLICT DO NOTHING) so the result is deterministic
    regardless of whether /auth/signup already auto-created a default profile,
    or another test already mutated it — every test that calls this can rely
    on these exact values without depending on run order.
    """
    conn = _sync_db()
    conn.autocommit = True
    try:
        with conn.cursor() as cur:
            cur.execute(
                """
                INSERT INTO profiles
                    (user_id, weekly_budget, calorie_target,
                     protein_target, carb_target, fat_target,
                     dietary_restrictions, kitchen_equipment, meal_preferences)
                VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s)
                ON CONFLICT (user_id) DO UPDATE SET
                    weekly_budget = EXCLUDED.weekly_budget,
                    calorie_target = EXCLUDED.calorie_target,
                    protein_target = EXCLUDED.protein_target,
                    carb_target = EXCLUDED.carb_target,
                    fat_target = EXCLUDED.fat_target,
                    dietary_restrictions = EXCLUDED.dietary_restrictions,
                    kitchen_equipment = EXCLUDED.kitchen_equipment,
                    meal_preferences = EXCLUDED.meal_preferences
                """,
                (
                    user_id,
                    180.50,       # $180.50 — Numeric(10,2) column
                    2200,         # calorie_target
                    120,          # protein_target
                    200,          # carb_target
                    70,           # fat_target
                    json.dumps({"allergies": [], "diets": []}),
                    json.dumps(["oven", "stove"]),
                    json.dumps(["Breakfast", "Lunch", "Dinner"]),
                ),
            )
    finally:
        conn.close()


def _get_user_id(email: str) -> int:
    """Return the DB id for *email* (user must already exist)."""
    conn = _sync_db()
    try:
        with conn.cursor() as cur:
            cur.execute("SELECT id FROM users WHERE email = %s", (email,))
            row = cur.fetchone()
            if row is None:
                raise ValueError(f"No user found with email={email!r}")
            return row[0]
    finally:
        conn.close()


def _insert_recipes() -> list:
    """Insert two basic test recipes and return their IDs."""
    conn = _sync_db()
    conn.autocommit = True
    ids = []
    try:
        with conn.cursor() as cur:
            for title, rating in [("Test Meal A", 5.0), ("Test Meal B", 4.0)]:
                cur.execute(
                    """
                    INSERT INTO recipes
                        (title, prep_time, cook_time, servings,
                         calories, protein, carbs, fat, cost_per_serving, rating)
                    VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
                    RETURNING id
                    """,
                    (title, 5, 5, 1, 700, 40.0, 70.0, 20.0, 2.00, rating),
                )
                row = cur.fetchone()
                if row is not None:
                    ids.append(row[0])
    finally:
        conn.close()
    return ids


# ─── Test credentials ─────────────────────────────────────────────────────────

TEST_EMAIL = "integration_test_user@example.com"
TEST_PASSWORD = "testpassword123"

# ─── Fixtures ─────────────────────────────────────────────────────────────────

@pytest.fixture(scope="module")
def client():
    with TestClient(app) as c:
        yield c


@pytest.fixture(scope="module")
def auth_headers(client):
    """Create a test user, log in, and yield the JWT auth headers.
    Tears the user down after all module tests have run.
    """
    _delete_user(TEST_EMAIL)  # clean slate

    resp = client.post("/auth/signup", json={"email": TEST_EMAIL, "password": TEST_PASSWORD})
    assert resp.status_code == 201

    resp = client.post("/auth/login", data={"username": TEST_EMAIL, "password": TEST_PASSWORD})
    assert resp.status_code == 200
    token = resp.json()["access_token"]

    yield {"Authorization": f"Bearer {token}"}

    _delete_user(TEST_EMAIL)  # cleanup


# ─── Tests ────────────────────────────────────────────────────────────────────

def test_profile_flow(client, auth_headers):
    # 1. GET right after signup → 200: /auth/signup auto-creates a default
    #    profile for every new user, so one always exists by this point.
    resp = client.get("/profile", headers=auth_headers)
    assert resp.status_code == 200
    assert resp.json()["calorie_target"] == 2000

    # 2. POST create → 400, a profile already exists for this user
    resp = client.post("/profile", json={
        "weekly_budget": 150.00,
        "calorie_target": 2000,
        "protein_target": 120,
        "carb_target": 200,
        "fat_target": 70,
        "dietary_restrictions": {"allergies": [], "diets": []},
        "kitchen_equipment": ["oven", "stove"],
        "meal_preferences": ["Breakfast", "Lunch", "Dinner"],
    }, headers=auth_headers)
    assert resp.status_code == 400

    # 3. PUT partial update
    resp = client.put("/profile", json={"weekly_budget": 180.50, "calorie_target": 2200}, headers=auth_headers)
    assert resp.status_code == 200
    assert resp.json()["weekly_budget"] == "180.50"
    assert resp.json()["calorie_target"] == 2200


def test_recipe_flow(client, auth_headers):
    # 1. POST create recipe
    resp = client.post("/recipes", json={
        "title": "Test Integration Pasta",
        "instructions": "Boil water, cook pasta, eat.",
        "prep_time": 10,
        "cook_time": 15,
        "servings": 2,
        "calories": 400,
        "protein": 15.5,
        "carbs": 60.0,
        "fat": 10.0,
        "cost_per_serving": 1.50,
        "image_url": "http://example.com/pasta.jpg",
        "rating": 4.50,
        "ingredients": [],
    }, headers=auth_headers)
    assert resp.status_code == 201
    recipe_id = resp.json()["id"]

    # 2. GET list
    resp = client.get("/recipes", headers=auth_headers)
    assert resp.status_code == 200
    assert any(r["title"] == "Test Integration Pasta" for r in resp.json())

    # 3. GET detail
    resp = client.get(f"/recipes/{recipe_id}", headers=auth_headers)
    assert resp.status_code == 200
    assert resp.json()["rating"] == "4.50"

    _delete_recipes([recipe_id])


def test_meal_plan_and_grocery_list_flow(client, auth_headers):
    # Ensure a profile exists for this user even when running in isolation
    # (test_profile_flow may not have run before this test).
    user_id = _get_user_id(TEST_EMAIL)
    _create_profile(user_id)
    recipe_ids = _insert_recipes()
    try:
        # 1. Generate meal plan
        resp = client.post("/meal-plans/generate", headers=auth_headers)
        assert resp.status_code == 200, resp.text
        meal_plan_id = resp.json()["id"]
        assert len(resp.json()["entries"]) > 0

        # 2. List meal plans
        resp = client.get("/meal-plans", headers=auth_headers)
        assert resp.status_code == 200
        assert any(p["id"] == meal_plan_id for p in resp.json())

        # 3. Get specific meal plan
        resp = client.get(f"/meal-plans/{meal_plan_id}", headers=auth_headers)
        assert resp.status_code == 200
        assert resp.json()["id"] == meal_plan_id

        # 4. Generate grocery list (no ingredients, so empty items list is fine)
        resp = client.post(f"/grocery-lists/generate/{meal_plan_id}", headers=auth_headers)
        assert resp.status_code == 201
        grocery_list_id = resp.json()["id"]

        # 5. List grocery lists
        resp = client.get("/grocery-lists", headers=auth_headers)
        assert resp.status_code == 200
        assert any(g["id"] == grocery_list_id for g in resp.json())

        # 6. Get specific grocery list
        resp = client.get(f"/grocery-lists/{grocery_list_id}", headers=auth_headers)
        assert resp.status_code == 200

    finally:
        _delete_recipes(recipe_ids)


def test_dashboard_endpoints(client, auth_headers):
    user_id = _get_user_id(TEST_EMAIL)
    _create_profile(user_id)

    # 1. Summary endpoint — shape check, values depend on whatever state
    #    earlier tests in this module left behind, so don't assert exact counts.
    resp = client.get("/dashboard", headers=auth_headers)
    assert resp.status_code == 200
    body = resp.json()
    assert "total_meals" in body
    assert "upcoming_groceries" in body
    assert "recent_recipes" in body
    assert isinstance(body["upcoming_groceries"], list)

    # 2. Budget history — default range
    resp = client.get("/dashboard/budget-history", headers=auth_headers)
    assert resp.status_code == 200
    assert "history" in resp.json()

    # 3. Budget history — months param bounds (see pagination fix)
    resp = client.get("/dashboard/budget-history?months=6", headers=auth_headers)
    assert resp.status_code == 200
    resp = client.get("/dashboard/budget-history?months=9999", headers=auth_headers)
    assert resp.status_code == 422
    resp = client.get("/dashboard/budget-history?months=0", headers=auth_headers)
    assert resp.status_code == 422

    # 4. Nutrition stats — includes profile targets
    resp = client.get("/dashboard/nutrition-stats?range=week", headers=auth_headers)
    assert resp.status_code == 200
    body = resp.json()
    assert body["range"] == "week"
    assert "totals" in body
    assert body["targets"]["calories"] == 2200 * 7  # from _create_profile, ×7 days


def test_saved_recipe_flow(client, auth_headers):
    # Create a recipe to save
    resp = client.post("/recipes", json={
        "title": "Test Saved Recipe",
        "instructions": "Mix and serve.",
        "prep_time": 5,
        "cook_time": 0,
        "servings": 1,
        "calories": 300,
        "protein": 10.0,
        "carbs": 40.0,
        "fat": 8.0,
        "cost_per_serving": 1.00,
        "ingredients": [],
    }, headers=auth_headers)
    assert resp.status_code == 201
    recipe_id = resp.json()["id"]

    try:
        # 1. Save it
        resp = client.post(f"/saved-recipes/{recipe_id}", json={"personal_notes": "yum"}, headers=auth_headers)
        assert resp.status_code == 201
        assert resp.json()["personal_notes"] == "yum"
        assert resp.json()["recipe"]["id"] == recipe_id

        # 2. Saving again → 409 conflict
        resp = client.post(f"/saved-recipes/{recipe_id}", headers=auth_headers)
        assert resp.status_code == 409

        # 3. List includes it
        resp = client.get("/saved-recipes", headers=auth_headers)
        assert resp.status_code == 200
        assert any(sr["recipe_id"] == recipe_id for sr in resp.json())

        # 4. Get single
        resp = client.get(f"/saved-recipes/{recipe_id}", headers=auth_headers)
        assert resp.status_code == 200

        # 5. Update notes/rating
        resp = client.put(f"/saved-recipes/{recipe_id}", json={"personal_rating": 4.5}, headers=auth_headers)
        assert resp.status_code == 200
        assert float(resp.json()["personal_rating"]) == 4.5
        assert resp.json()["personal_notes"] == "yum"  # untouched field preserved

        # 6. Remove
        resp = client.delete(f"/saved-recipes/{recipe_id}", headers=auth_headers)
        assert resp.status_code == 204

        # 7. Now gone
        resp = client.get(f"/saved-recipes/{recipe_id}", headers=auth_headers)
        assert resp.status_code == 404

    finally:
        _delete_recipes([recipe_id])


def test_grocery_list_item_operations(client, auth_headers):
    # Two ingredients so we have two distinct grocery-list items to work with
    ing_ids = []
    for name in ["Test Ingredient A", "Test Ingredient B"]:
        resp = client.post("/ingredients", json={"name": name, "default_unit": "g"}, headers=auth_headers)
        assert resp.status_code == 201
        ing_ids.append(resp.json()["id"])

    resp = client.post("/recipes", json={
        "title": "Test Grocery Recipe",
        "prep_time": 5, "cook_time": 5, "servings": 1,
        "calories": 200, "protein": 5.0, "carbs": 20.0, "fat": 5.0,
        "cost_per_serving": 1.0,
        "ingredients": [
            {"ingredient_id": ing_ids[0], "quantity": 100, "unit": "g"},
            {"ingredient_id": ing_ids[1], "quantity": 2, "unit": "pcs"},
        ],
    }, headers=auth_headers)
    assert resp.status_code == 201
    recipe_id = resp.json()["id"]

    try:
        # 1. Generate a grocery list from the recipe
        resp = client.post(f"/grocery-lists/from-recipe/{recipe_id}", headers=auth_headers)
        assert resp.status_code == 201
        gl = resp.json()
        list_id = gl["id"]
        assert gl["source_recipe_title"] == "Test Grocery Recipe"
        items = gl["items"]
        assert len(items) == 2
        item_a, item_b = items[0], items[1]

        # 2. Toggle one item's checked state
        resp = client.put(f"/grocery-lists/items/{item_a['id']}", json={"is_checked": True}, headers=auth_headers)
        assert resp.status_code == 200
        updated = next(i for i in resp.json()["items"] if i["id"] == item_a["id"])
        assert updated["is_checked"] is True

        # 3. Clear checked items — should remove item_a, leave item_b
        resp = client.delete(f"/grocery-lists/{list_id}/checked", headers=auth_headers)
        assert resp.status_code == 204
        resp = client.get(f"/grocery-lists/{list_id}", headers=auth_headers)
        remaining_ids = {i["id"] for i in resp.json()["items"]}
        assert item_a["id"] not in remaining_ids
        assert item_b["id"] in remaining_ids

        # 4. Delete the remaining item directly
        resp = client.delete(f"/grocery-lists/items/{item_b['id']}", headers=auth_headers)
        assert resp.status_code == 204

        # 5. Delete the whole list
        resp = client.delete(f"/grocery-lists/{list_id}", headers=auth_headers)
        assert resp.status_code == 204
        resp = client.get(f"/grocery-lists/{list_id}", headers=auth_headers)
        assert resp.status_code == 404

    finally:
        _delete_recipes([recipe_id])
