# backend/app/main.py
"""
Entry point for the FastAPI application.
Initializes the FastAPI app instance and registers all API routers.
"""
import sys
from pathlib import Path
from contextlib import asynccontextmanager

# Ensure the parent directory containing 'backend' is in sys.path
backend_dir = Path(__file__).resolve().parent.parent.parent
if str(backend_dir) not in sys.path:
    sys.path.insert(0, str(backend_dir))

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text
from slowapi import _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded
from slowapi.middleware import SlowAPIMiddleware

from backend.app.core.database import engine
from backend.app.core.limiter import limiter
from backend.app.core.config import settings
from backend.app.core.body_size_limit import BodySizeLimitMiddleware
from backend.app.api.health import router as health_router
from backend.app.api.auth import router as auth_router
from backend.app.api.meal_plan import router as meal_plan_router
from backend.app.api.profile import router as profile_router
from backend.app.api.recipe import router as recipe_router, ingredients_router
from backend.app.api.grocery_list import router as grocery_list_router
from backend.app.api.dashboard import router as dashboard_router
from backend.app.api.saved_recipe import router as saved_recipe_router


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Verify database connectivity on startup.

    Schema migrations are now fully managed by Alembic.
    Run `alembic upgrade head` before starting the server.
    """
    try:
        async with engine.begin() as conn:
            await conn.execute(text("SELECT 1"))
        print("[Startup] Database connection verified.")
    except Exception as err:
        print(f"[Startup] WARNING: Could not connect to database: {err}")
    yield


app = FastAPI(title="BudgetBites API", lifespan=lifespan)

# ---- Rate limiting ----
app.state.limiter = limiter
# slowapi's handler is typed to take RateLimitExceeded specifically (correct —
# Starlette only ever dispatches matching exceptions to it at runtime), but
# add_exception_handler's stub expects the more generic Exception. Known
# slowapi/Starlette stub mismatch, not a real type error.
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)  # type: ignore[arg-type]
app.add_middleware(SlowAPIMiddleware)

# ---- CORS configuration ----
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ---- Request body size limit (added last so it runs outermost, i.e.
# rejects oversized bodies before CORS/rate-limit middleware process them) ----
app.add_middleware(BodySizeLimitMiddleware, max_bytes=settings.MAX_REQUEST_BODY_BYTES)

# Include the routers
app.include_router(health_router)
app.include_router(auth_router)
app.include_router(meal_plan_router)
app.include_router(profile_router)
app.include_router(recipe_router)
app.include_router(ingredients_router)
app.include_router(grocery_list_router)
app.include_router(dashboard_router)
app.include_router(saved_recipe_router)


# ── Admin / Utility endpoints ─────────────────────────────────────────────
from fastapi import Depends
from sqlalchemy.ext.asyncio import AsyncSession
from backend.app.core.database import get_async_session
from backend.app.api.deps import get_current_admin_user
from backend.app.models.user import User


@app.post("/admin/seed-recipes", tags=["admin"])
async def admin_seed_recipes(
    current_user: User = Depends(get_current_admin_user),
    db: AsyncSession = Depends(get_async_session),
):
    """Seed the database with built-in budget-friendly recipes. Admin-only.

    Safe to call multiple times — existing recipes are skipped by title.
    Returns a summary of how many were inserted vs skipped.
    """
    from backend.app.services.recipe_seeder import seed_recipes
    result = await seed_recipes(db)
    return {"status": "ok", **result}
