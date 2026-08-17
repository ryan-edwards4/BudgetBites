"""Manual dev script: unauthenticated probe of POST /meal-plans/generate.

Useful for eyeballing the raw error response shape while the server is
running locally. Requires a live server at http://localhost:8000.

Run from the repo root with the project's venv active:
    python -m scripts.manual_meal_plan_probe
"""
import asyncio

import httpx


async def main():
    async with httpx.AsyncClient() as client:
        print("Testing POST /meal-plans/generate")
        try:
            resp = await client.post("http://localhost:8000/meal-plans/generate")
            print("Status:", resp.status_code)
            print("Body:", resp.text)
        except Exception as e:
            print("Error:", e)


if __name__ == "__main__":
    asyncio.run(main())
