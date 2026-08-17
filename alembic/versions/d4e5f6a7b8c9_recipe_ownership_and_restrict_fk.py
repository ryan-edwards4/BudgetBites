"""recipe ownership and restrict meal_plan_entries recipe FK

Revision ID: d4e5f6a7b8c9
Revises: c3d4e5f6a7b8
Create Date: 2026-08-05 00:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'd4e5f6a7b8c9'
down_revision: Union[str, Sequence[str], None] = 'c3d4e5f6a7b8'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # Track recipe ownership. NULL means a built-in/seeded library recipe that
    # no regular user may edit or delete via the API.
    op.add_column(
        'recipes',
        sa.Column('created_by_user_id', sa.Integer(), nullable=True),
    )
    op.create_foreign_key(
        'recipes_created_by_user_id_fkey',
        'recipes', 'users',
        ['created_by_user_id'], ['id'],
        ondelete='SET NULL',
    )

    # A recipe still referenced by a meal plan's history can no longer be
    # deleted out from under it (previously CASCADE would silently wipe every
    # user's meal plan entries that referenced the deleted recipe).
    op.drop_constraint(
        'meal_plan_entries_recipe_id_fkey',
        'meal_plan_entries',
        type_='foreignkey',
    )
    op.create_foreign_key(
        'meal_plan_entries_recipe_id_fkey',
        'meal_plan_entries', 'recipes',
        ['recipe_id'], ['id'],
        ondelete='RESTRICT',
    )


def downgrade() -> None:
    op.drop_constraint(
        'meal_plan_entries_recipe_id_fkey',
        'meal_plan_entries',
        type_='foreignkey',
    )
    op.create_foreign_key(
        'meal_plan_entries_recipe_id_fkey',
        'meal_plan_entries', 'recipes',
        ['recipe_id'], ['id'],
        ondelete='CASCADE',
    )

    op.drop_constraint('recipes_created_by_user_id_fkey', 'recipes', type_='foreignkey')
    op.drop_column('recipes', 'created_by_user_id')
