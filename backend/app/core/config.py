"""
Manages application configuration and environment variables.
Uses Pydantic to validate and load settings (like the database URL and secret keys) from the environment or a .env file.
"""
# backend/app/core/config.py
from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """
    Application configuration loaded from environment variables or a .env file.
    FastAPI and SQLAlchemy import this module to obtain the DB URL,
    secret key for JWT, and other runtime settings.
    """
    DATABASE_URL: str
    SECRET_KEY: str
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 30
    ENVIRONMENT: str = "development"
    SPOONACULAR_API_KEY: str = ""

    # Maximum accepted request body size, in bytes. Rejects oversized
    # payloads before they reach Pydantic parsing (default: 1 MiB).
    MAX_REQUEST_BODY_BYTES: int = 1 * 1024 * 1024

    # Comma-separated list of allowed CORS origins. Defaults cover the usual
    # local dev ports; override via env var for staging/production so the
    # allowlist doesn't have to be hardcoded in source.
    CORS_ORIGINS: str = "http://localhost:5173,http://localhost:3000,http://127.0.0.1:5173,http://127.0.0.1:3000"

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore"
    )

    @property
    def cors_origins_list(self) -> list[str]:
        return [origin.strip() for origin in self.CORS_ORIGINS.split(",") if origin.strip()]


# Export a singleton for easy import elsewhere.
# pyright sees DATABASE_URL/SECRET_KEY as required constructor args since it
# can't know pydantic-settings fills them from the environment/.env at
# runtime — this is the standard, documented false positive for that pattern.
settings = Settings()  # type: ignore[call-arg]
