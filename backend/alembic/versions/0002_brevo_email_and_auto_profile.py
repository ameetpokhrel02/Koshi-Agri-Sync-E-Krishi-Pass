"""Add Brevo email verification & OCR auto-profile columns

Revision ID: 0002_brevo_email_and_auto_profile
Revises: 0001_initial_schema
Create Date: 2026-12-14
"""
from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa

revision: str = "0002_brevo_email_and_auto_profile"
down_revision: Union[str, None] = "0001_initial_schema"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.execute("ALTER TYPE user_role_enum ADD VALUE IF NOT EXISTS 'SUPER_ADMIN'")

    op.add_column("users", sa.Column("email", sa.String(160), nullable=True, unique=True))
    op.create_index("ix_users_email", "users", ["email"])
    op.add_column(
        "users",
        sa.Column("email_verified", sa.Boolean(), nullable=False, server_default=sa.false()),
    )
    op.add_column(
        "users",
        sa.Column("profile_completed", sa.Boolean(), nullable=False, server_default=sa.false()),
    )
    op.add_column(
        "users",
        sa.Column("kyc_verified", sa.Boolean(), nullable=False, server_default=sa.false()),
    )
    op.add_column("users", sa.Column("avatar_b64", sa.Text(), nullable=True))
    op.add_column("users", sa.Column("id_doc_hash", sa.String(64), nullable=True))
    op.add_column("users", sa.Column("dob_bs", sa.String(16), nullable=True))
    op.add_column("users", sa.Column("gender", sa.String(16), nullable=True))

    op.add_column(
        "farmers",
        sa.Column("profile_completed", sa.Boolean(), nullable=False, server_default=sa.false()),
    )
    op.add_column("farmers", sa.Column("avatar_b64", sa.Text(), nullable=True))
    op.add_column("farmers", sa.Column("dob_bs", sa.String(16), nullable=True))
    op.add_column("farmers", sa.Column("gender", sa.String(16), nullable=True))


def downgrade() -> None:
    op.drop_column("farmers", "gender")
    op.drop_column("farmers", "dob_bs")
    op.drop_column("farmers", "avatar_b64")
    op.drop_column("farmers", "profile_completed")

    op.drop_index("ix_users_email", table_name="users")
    op.drop_column("users", "gender")
    op.drop_column("users", "dob_bs")
    op.drop_column("users", "id_doc_hash")
    op.drop_column("users", "avatar_b64")
    op.drop_column("users", "kyc_verified")
    op.drop_column("users", "profile_completed")
    op.drop_column("users", "email_verified")
    op.drop_column("users", "email")
