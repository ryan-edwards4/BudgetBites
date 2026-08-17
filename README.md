# BudgetBites

A full-stack meal-planning app for eating well on a tight budget. The core piece is a
constraint solver (Google OR-Tools CP-SAT) that picks a full week of meals satisfying
your weekly budget **and** your daily macro targets at the same time — not just the
cheapest plan, and not just a plan that hits your macros, but one that does both.

## Mission

Eating on a budget and eating to hit nutrition goals are usually treated as two
separate problems — a cheap-eats list here, a macro calculator there — and reconciling
them by hand every week is tedious enough that most people just don't. BudgetBites
exists to close that gap: give it a weekly grocery budget and a set of calorie/macro
targets, and it finds an actual 7-day meal plan that satisfies both simultaneously,
using real constraint optimization rather than a rough heuristic. When no plan can
satisfy both, it says so precisely — "the cheapest possible plan costs $X but your
budget is $Y" — instead of quietly picking one goal over the other.

## What it does

- **Profile setup** — weekly grocery budget, calorie/macro targets, dietary restrictions
  and allergies, kitchen equipment, and which meal slots you want to plan for.
- **Recipe library** — a browsable catalogue of recipes with ratings and allergen tags,
  plus the ability to create and edit your own.
- **Automated meal planner** — the CP-SAT solver builds a 7-day plan that fits the
  budget and hits calorie/protein/carb/fat targets within tolerance. If no plan fits,
  it automatically retries with a relaxed tolerance, and if it still can't find one, it
  runs a diagnostic solve to explain *why* (e.g. "the cheapest possible plan costs
  $X but your budget is $Y") instead of just failing silently.
- **Smart grocery list** — aggregates ingredients across the week's meals, merges
  duplicates ("2 onions," not "1 onion + 1 onion"), and converts raw quantities into
  shopper-friendly units.
- **Saved recipes** — bookmark recipes with personal notes and ratings; the planner
  gives a slight preference to recipes you've rated highly.
- **Dashboard** — weekly nutrition and budget tracking against your targets.

## Tech stack

**Backend:** FastAPI, SQLAlchemy 2.0 (async), PostgreSQL, Alembic, Google OR-Tools,
JWT auth (python-jose + passlib).

**Frontend:** React 19, Vite, React Router. Plain CSS with a small design-token system
(no UI framework).

## Architecture

### High level

A React SPA talks to a FastAPI backend over JSON/REST, authenticated with short-lived
JWT bearer tokens. The backend is the only thing that talks to Postgres — the schema
is entirely Alembic-managed, and the meal-plan solver runs as a service layer inside
the API process rather than a separate microservice.

```mermaid
flowchart LR
    subgraph Client
        UI[React SPA<br/>Vite + React Router]
    end

    subgraph Backend[FastAPI backend]
        API[API routers<br/>auth · profile · recipes · meal-plans · grocery-lists]
        Solver[MealPlanGenerator<br/>OR-Tools CP-SAT]
        Auth[JWT auth + rate limiting]
    end

    DB[(PostgreSQL)]

    UI -- "Bearer JWT / REST+JSON" --> API
    API --> Auth
    API -- "profile + recipes" --> DB
    API -- "generate plan" --> Solver
    Solver -- "read/write" --> DB
```

There's no separate job queue or worker process: a meal-plan generation request runs
the solve synchronously from the client's point of view, but the CPU-bound CP-SAT
solve itself is offloaded to a thread (`asyncio.to_thread`) so it doesn't block the
event loop for other requests while it runs.

### Low level

**Meal plan generation** (`backend/app/services/meal_generator.py`) is the most
architecturally interesting piece of the app. On a generate request, `MealPlanGenerator`:

1. Loads the user's `Profile` (budget, macro targets, meal-slot preferences) and every
   `Recipe`, then filters out recipes that conflict with the user's allergies —
   *before* the model is built, so the solver never has to consider them.
2. Scales every recipe's cost/macro fields to integers (cost → cents, macros → tenths
   of a gram) because CP-SAT is an integer solver.
3. Builds a boolean-variable CP-SAT model: `x[day, slot, recipe]` for every possible
   assignment, with `add_exactly_one` constraints per day/slot, a weekly total-cost
   constraint against the budget, and per-day macro-range constraints at ±15% tolerance
   (default). The objective maximizes recipe variety across the week, then prefers
   cheaper plans and recipes the user has personally rated highly as tiebreakers.
4. If the model is infeasible, the API layer retries once with a relaxed ±25%
   tolerance. If it's *still* infeasible, `diagnose_infeasibility` runs two fast
   secondary solves in parallel (cheapest-possible-plan ignoring macros, and
   max-achievable-protein within budget) to identify which constraint is actually the
   bottleneck, and returns a specific, actionable message instead of a bare failure.
5. On success, the boolean assignments are mapped back into `MealPlan` /
   `MealPlanEntry` ORM rows and persisted, replacing any existing plan for that
   user/week.

**Auth** (`backend/app/core/security.py`, `backend/app/api/deps.py`) is stateless JWT
bearer auth with a stateful revocation hook: tokens carry the user id (`sub`) and a
`token_version` claim (`ver`), signed with HS256. Every request's `get_current_user`
dependency decodes the token and compares `ver` against the user's current
`token_version` column in Postgres — logout (or any other revocation) just increments
that column, which instantly invalidates every previously issued token for that user
without needing a token blocklist. Passwords are hashed with bcrypt
(`passlib`); login/signup are rate-limited per-IP (`slowapi`) to blunt brute-force and
credential-stuffing attempts.

## Getting started

### Option A — Docker

```bash
git clone <this-repo>
cd budgetbites
cp .env.example .env
make setup   # builds containers, runs migrations, seeds the recipe library
make dev     # starts Postgres + API + frontend dev server
```

### Option B — Local (no Docker)

Requires Python 3.11+, [Poetry](https://python-poetry.org/), Node 20+, and a local
PostgreSQL instance.

```bash
cp .env.example .env          # edit DATABASE_URL to match your local Postgres
make setup-local              # poetry install + npm install
make migrate                  # apply database migrations
make seed                     # seed the built-in recipe library
make dev-backend              # terminal 1 — API on :8000
make dev-frontend             # terminal 2 — frontend on :5173
```

The app runs at `http://localhost:5173`; interactive API docs are at
`http://localhost:8000/docs`.

Run `make help` to see every available command.

## Running tests

```bash
make test-backend    # pytest, requires a running Postgres + applied migrations
make test-frontend   # vitest + build
```

## Project structure

```
backend/app/
  api/          FastAPI routers (auth, profile, recipes, meal-plans, grocery-lists, ...)
  core/         config, database session, security/JWT
  models/       SQLAlchemy ORM models
  schemas/      Pydantic request/response schemas
  services/     meal_generator.py (the CP-SAT solver), recipe_seeder.py
  tests/        pytest suite
alembic/        database migrations
frontend/src/
  pages/        route-level views
  components/   shared UI components + modals
  context/      auth and toast providers
  styles/       design tokens and global CSS
scripts/        one-off/manual maintenance scripts (DB seeding, smoke checks)
```

## License

MIT — see [LICENSE](./LICENSE).
