"""Seed the database with the built-in budget-friendly recipe library.

This is the same logic as `POST /admin/seed-recipes`, but runs directly
against the database without needing a running server or an auth token —
handy for a fresh local setup. Safe to run multiple times; existing
recipes are skipped by title.

Run from the repo root with the project's venv active:
    python -m scripts.seed_recipes
"""
import asyncio

from backend.app.core.database import AsyncSessionLocal
from backend.app.services.recipe_seeder import seed_recipes


async def main():
    async with AsyncSessionLocal() as db:
        result = await seed_recipes(db)
        print(f"Inserted: {result['inserted']}, skipped (already existed): {result['skipped']}")


if __name__ == "__main__":
    asyncio.run(main())
