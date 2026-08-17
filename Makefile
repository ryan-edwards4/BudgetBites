.PHONY: help setup dev stop clean setup-local dev-backend dev-frontend test test-backend test-frontend lint lint-backend lint-frontend seed migrate migrate-new

help: ## Show this help message
	@grep -E '^[a-zA-Z_-]+:.*?## .*$$' $(MAKEFILE_LIST) | sort | \
		awk 'BEGIN {FS = ":.*?## "}; {printf "\033[36m%-20s\033[0m %s\n", $$1, $$2}'

# ─── Docker Commands ──────────────────────────────────────────────
# Runs Postgres + the FastAPI backend + the Vite dev server, each in a
# container. See docker-compose.yml / backend/Dockerfile / frontend/Dockerfile.

setup: ## First-time Docker setup: build containers, run migrations, seed recipes
	docker compose build
	docker compose up -d db
	@echo "Waiting for database..."
	@sleep 3
	docker compose run --rm backend alembic upgrade head
	docker compose run --rm backend python -m scripts.seed_recipes
	@echo "Setup complete. Run 'make dev' to start."

dev: ## Start all services in development mode
	docker compose up

stop: ## Stop all services
	docker compose down

clean: ## Stop all services and remove volumes (WARNING: deletes DB data)
	docker compose down -v

# ─── Local Development (without Docker) ──────────────────────────
# Requires a local PostgreSQL instance (see .env / .env.example for the
# expected connection string) and Poetry (https://python-poetry.org/).

setup-local: ## Set up for local development (no Docker, requires local PostgreSQL + Poetry)
	poetry install
	cd frontend && npm install

dev-backend: ## Run backend locally (requires local PostgreSQL, run from repo root)
	poetry run uvicorn backend.app.main:app --reload --port 8000

dev-frontend: ## Run frontend locally
	cd frontend && npm run dev

# ─── Testing ─────────────────────────────────────────────────────

test: test-backend test-frontend ## Run all tests

test-backend: ## Run backend tests
	poetry run pytest backend/app/tests/ -v --tb=short

test-frontend: ## Run frontend tests (vitest) and build
	cd frontend && npm run test && npm run build

# ─── Code Quality ────────────────────────────────────────────────
# No linter is pinned as a project dependency yet; pyright runs via npx
# so it works without an extra install step.

lint: lint-backend lint-frontend ## Run linters on backend and frontend

lint-backend: ## Type-check the backend with pyright
	npx --yes pyright backend/app

lint-frontend: ## Lint the frontend with oxlint
	cd frontend && npm run lint

# ─── Database ────────────────────────────────────────────────────

seed: ## Seed the local database with the built-in recipe library
	poetry run python -m scripts.seed_recipes

migrate: ## Run database migrations
	poetry run alembic upgrade head

migrate-new: ## Create a new migration (usage: make migrate-new msg="add users table")
	poetry run alembic revision --autogenerate -m "$(msg)"
