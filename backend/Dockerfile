# Build context is the REPO ROOT (see docker-compose.yml: context: .), not
# this directory — backend/app/main.py imports as `backend.app.main`, which
# only resolves if the `backend` package is importable from the working
# directory, i.e. its parent (the repo root) must be what gets copied in.
FROM python:3.11-slim

WORKDIR /app

RUN pip install --no-cache-dir poetry==2.4.1 \
    && poetry config virtualenvs.create false

# Install dependencies first for better layer caching.
COPY pyproject.toml poetry.lock* ./
RUN poetry install --no-root --no-interaction --no-ansi

RUN adduser --disabled-password --gecos "" appuser
USER appuser

COPY backend ./backend
COPY alembic ./alembic
COPY alembic.ini ./

EXPOSE 8000

CMD ["uvicorn", "backend.app.main:app", "--host", "0.0.0.0", "--port", "8000"]
