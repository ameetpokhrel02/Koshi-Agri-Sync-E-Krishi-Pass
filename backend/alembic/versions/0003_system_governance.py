"""Add system_governance table for Super-Admin control plane

Revision ID: 0003_system_governance
Revises: 0002_brevo_email_and_auto_profile
Create Date: 2026-12-14
"""
from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision: str = "0003_system_governance"
down_revision: Union[str, None] = "0002_brevo_email_and_auto_profile"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "system_governance",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("version_tag", sa.String(32), nullable=False, server_default="v1.0.0-mvp"),
        sa.Column("release_notes", sa.Text(), nullable=False),
        sa.Column("bug_reports_json", sa.JSON(), nullable=False),
        sa.Column("privacy_policy_md", sa.Text(), nullable=False),
        sa.Column("terms_md", sa.Text(), nullable=False),
        sa.Column("updated_by", postgresql.UUID(as_uuid=True), sa.ForeignKey("users.id"), nullable=True),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now()),
    )


def downgrade() -> None:
    op.drop_table("system_governance")
