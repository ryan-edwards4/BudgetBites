"""add tags to recipes

Revision ID: c3d4e5f6a7b8
Revises: b7f21a9c0d44
Create Date: 2026-08-04 00:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'c3d4e5f6a7b8'
down_revision: Union[str, Sequence[str], None] = 'b7f21a9c0d44'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # Allergen/diet tags used by MealPlanGenerator to filter out recipes that
    # conflict with a user's dietary_restrictions. Previously this filter read
    # a `tags` attribute that never existed on the model, so it silently
    # never excluded anything.
    op.add_column(
        'recipes',
        sa.Column('tags', sa.JSON(), nullable=False, server_default=sa.text("'[]'")),
    )


def downgrade() -> None:
    op.drop_column('recipes', 'tags')
