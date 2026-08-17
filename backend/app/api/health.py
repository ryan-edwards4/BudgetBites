"""
Defines the health check endpoint for the API.
Used to verify that the server is running and can successfully connect to the database.
"""
from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession
from backend.app.core.database import get_async_session
from sqlalchemy import text

router = APIRouter()

@router.get("/health")
async def health(session: AsyncSession = Depends(get_async_session)):
    # Simple DB ping to ensure connection works
    await session.execute(text("SELECT 1"))
    return {"status": "ok"}
