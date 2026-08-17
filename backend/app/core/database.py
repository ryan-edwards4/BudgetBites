"""
Configures the asynchronous SQLAlchemy database connection.
Provides the async engine, base model class, and a dependency for injecting database sessions into API routes.
"""
from typing import AsyncGenerator
from sqlalchemy.ext.asyncio import create_async_engine, async_sessionmaker, AsyncSession
from sqlalchemy.orm import declarative_base
from .config import settings

# Async engine – uses the DATABASE_URL from config (expects asyncpg driver)
engine = create_async_engine(
    settings.DATABASE_URL,
    echo=False,  # Set True for SQL logging during development
    future=True,
)

# Session factory for async sessions. async_sessionmaker (not the plain
# sessionmaker(class_=AsyncSession)) is what SQLAlchemy 2.0 types as actually
# returning AsyncSession/supporting `async with` — the old pattern type-checked
# as a plain (sync) Session.
AsyncSessionLocal = async_sessionmaker(
    bind=engine,
    class_=AsyncSession,
    expire_on_commit=False,
)

# Base class for all ORM models
Base = declarative_base()

# Dependency that can be used in FastAPI routes
async def get_async_session() -> AsyncGenerator[AsyncSession, None]:
    """Yield a new async DB session.
    FastAPI will automatically close it after the request.
    """
    async with AsyncSessionLocal() as session:
        yield session
