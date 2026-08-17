"""Manual dev script: print all user emails currently in the database.

Run from the repo root with the project's venv active:
    python -m scripts.check_db_users
"""
import asyncio

from backend.app.core.database import AsyncSessionLocal
from sqlalchemy import text


async def main():
    async with AsyncSessionLocal() as db:
        res = await db.execute(text("SELECT email FROM users;"))
        users = res.fetchall()
        print("Users in DB:", users)


if __name__ == "__main__":
    asyncio.run(main())
