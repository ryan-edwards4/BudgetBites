"""add recipe rating and check constraint

Revision ID: f92d73b22e11
Revises: e2ff756c5d99
Create Date: 2026-07-22 12:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'f92d73b22e11'
down_revision: Union[str, Sequence[str], None] = 'e2ff756c5d99'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # Add rating column to recipes
    op.add_column('recipes', sa.Column('rating', sa.Numeric(precision=3, scale=2), nullable=True))
    # Add check constraint to meal_plan_entries
    op.create_check_constraint(
        'ck_day_of_week',
        'meal_plan_entries',
        'day_of_week >= 0 AND day_of_week <= 6'
    )


def downgrade() -> None:
    # Drop check constraint
    op.drop_constraint('ck_day_of_week', 'meal_plan_entries', type_='check')
    # Drop rating column
    op.drop_column('recipes', 'rating')
