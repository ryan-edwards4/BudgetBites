"""Add health_goal to profiles, saved_recipes table, recipe_id on grocery_lists

Revision ID: b7f21a9c0d44
Revises: 00a004429878
Create Date: 2026-08-02 02:55:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'b7f21a9c0d44'
down_revision: Union[str, Sequence[str], None] = 'a1b2c3d4e5f6'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # Use raw SQL with IF NOT EXISTS so this migration is safe to run even if
    # the columns/table were already created by the old main.py lifespan hacks.

    # 1. Add health_goal column to profiles (idempotent)
    op.execute("ALTER TABLE profiles ADD COLUMN IF NOT EXISTS health_goal VARCHAR(255);")

    # 2. Add recipe_id column to grocery_lists (idempotent)
    op.execute("ALTER TABLE grocery_lists ADD COLUMN IF NOT EXISTS recipe_id INTEGER REFERENCES recipes(id) ON DELETE SET NULL;")

    # 3. Create saved_recipes table (idempotent)
    op.execute("""
        CREATE TABLE IF NOT EXISTS saved_recipes (
            id SERIAL PRIMARY KEY,
            user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            recipe_id INTEGER NOT NULL REFERENCES recipes(id) ON DELETE CASCADE,
            personal_notes TEXT NOT NULL DEFAULT '',
            personal_rating NUMERIC(3,2),
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            CONSTRAINT uq_user_recipe UNIQUE (user_id, recipe_id)
        );
    """)
    op.execute("CREATE INDEX IF NOT EXISTS ix_saved_recipes_id ON saved_recipes (id);")


def downgrade() -> None:
    op.execute("DROP INDEX IF EXISTS ix_saved_recipes_id;")
    op.execute("DROP TABLE IF EXISTS saved_recipes;")
    op.execute("ALTER TABLE grocery_lists DROP COLUMN IF EXISTS recipe_id;")
    op.execute("ALTER TABLE profiles DROP COLUMN IF EXISTS health_goal;")

