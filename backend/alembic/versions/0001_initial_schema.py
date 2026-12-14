"""Initial PostGIS schema for Koshi Agri-Sync

Revision ID: 0001_initial_schema
Revises:
Create Date: 2026-12-14
"""
from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql
import geoalchemy2

revision: str = "0001_initial_schema"
down_revision: Union[str, None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.execute("CREATE EXTENSION IF NOT EXISTS postgis")

    op.create_table(
        "municipalities",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("name_en", sa.String(120), nullable=False),
        sa.Column("name_ne", sa.String(120), nullable=False),
        sa.Column("district_en", sa.String(80), nullable=False),
        sa.Column("district_ne", sa.String(80), nullable=False),
        sa.Column("province", sa.String(40), nullable=False, server_default="Koshi"),
        sa.Column("code", sa.String(32), nullable=False, unique=True),
        sa.Column("boundary", geoalchemy2.types.Geometry(geometry_type="MULTIPOLYGON", srid=4326), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now()),
    )
    op.create_index("ix_municipalities_code", "municipalities", ["code"])

    op.create_table(
        "users",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("full_name_en", sa.String(120), nullable=False),
        sa.Column("full_name_ne", sa.String(120), nullable=False),
        sa.Column("phone", sa.String(20), nullable=False, unique=True),
        sa.Column("password_hash", sa.String(255), nullable=False),
        sa.Column(
            "role",
            sa.Enum("OPERATOR", "INSPECTOR", "MUNICIPAL_ADMIN", "WHOLESALER", name="user_role_enum"),
            nullable=False,
        ),
        sa.Column("municipality_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("municipalities.id"), nullable=False),
        sa.Column("ward_no", sa.Integer(), nullable=True),
        sa.Column("hub_or_gate_name", sa.String(160), nullable=True),
        sa.Column("pan_vat_no", sa.String(32), nullable=True),
        sa.Column("is_verified", sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now()),
    )
    op.create_index("ix_users_phone", "users", ["phone"])

    op.create_table(
        "farmers",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("full_name_en", sa.String(120), nullable=False),
        sa.Column("full_name_ne", sa.String(120), nullable=False),
        sa.Column("citizenship_no", sa.String(40), nullable=False, unique=True),
        sa.Column("pan_no", sa.String(20), nullable=True),
        sa.Column("phone", sa.String(20), nullable=False),
        sa.Column("municipality_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("municipalities.id"), nullable=False),
        sa.Column("ward_no", sa.Integer(), nullable=False),
        sa.Column("kyc_verified", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("ocr_confidence", sa.Float(), nullable=False, server_default="0"),
        sa.Column("id_doc_hash", sa.String(64), nullable=True),
        sa.Column("created_by", postgresql.UUID(as_uuid=True), sa.ForeignKey("users.id"), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now()),
    )
    op.create_index("ix_farmers_citizenship_no", "farmers", ["citizenship_no"])
    op.create_index("ix_farmers_phone", "farmers", ["phone"])

    op.create_table(
        "transit_passes",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("chalani_code", sa.String(32), nullable=False, unique=True),
        sa.Column("client_uuid", postgresql.UUID(as_uuid=True), nullable=False, unique=True),
        sa.Column("municipality_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("municipalities.id"), nullable=False),
        sa.Column("origin_ward", sa.Integer(), nullable=False),
        sa.Column("operator_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("users.id"), nullable=False),
        sa.Column("vehicle_no", sa.String(32), nullable=False),
        sa.Column("driver_name", sa.String(120), nullable=False),
        sa.Column("driver_phone", sa.String(20), nullable=False),
        sa.Column("destination_hub", sa.String(120), nullable=False),
        sa.Column("total_weight_kg", sa.Numeric(10, 2), nullable=False),
        sa.Column("municipal_tax_npr", sa.Numeric(10, 2), nullable=False),
        sa.Column("tax_paid", sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.Column("hmac_signature", sa.Text(), nullable=False),
        sa.Column(
            "status",
            sa.Enum("ISSUED", "VERIFIED_EXIT", "FLAGGED", "DELIVERED", name="transit_pass_status_enum"),
            nullable=False,
            server_default="ISSUED",
        ),
        sa.Column("issued_at", sa.DateTime(timezone=True), server_default=sa.func.now()),
    )
    op.create_index("ix_transit_passes_chalani_code", "transit_passes", ["chalani_code"])
    op.create_index("ix_transit_passes_client_uuid", "transit_passes", ["client_uuid"])

    op.create_table(
        "harvest_entries",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("client_uuid", postgresql.UUID(as_uuid=True), nullable=False, unique=True),
        sa.Column("farmer_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("farmers.id"), nullable=False),
        sa.Column("operator_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("users.id"), nullable=False),
        sa.Column("municipality_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("municipalities.id"), nullable=False),
        sa.Column("ward_no", sa.Integer(), nullable=False),
        sa.Column(
            "crop_type",
            sa.Enum("CARDAMOM", "GINGER", "AKABARE", "CABBAGE", "POTATO", "OTHER", name="crop_type_enum"),
            nullable=False,
        ),
        sa.Column("grade", sa.Enum("A", "B", "C", name="crop_grade_enum"), nullable=False),
        sa.Column("net_weight_kg", sa.Numeric(10, 2), nullable=False),
        sa.Column("rate_per_kg", sa.Numeric(10, 2), nullable=False),
        sa.Column("total_value_npr", sa.Numeric(12, 2), nullable=False),
        sa.Column("transit_pass_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("transit_passes.id"), nullable=True),
        sa.Column("recorded_at_bs", sa.String(16), nullable=False),
        sa.Column("recorded_at", sa.DateTime(timezone=True), server_default=sa.func.now()),
    )
    op.create_index("ix_harvest_entries_client_uuid", "harvest_entries", ["client_uuid"])

    op.create_table(
        "checkpost_logs",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("client_uuid", postgresql.UUID(as_uuid=True), nullable=True, unique=True),
        sa.Column("transit_pass_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("transit_passes.id"), nullable=True),
        sa.Column("inspector_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("users.id"), nullable=False),
        sa.Column("gate_name", sa.String(120), nullable=False),
        sa.Column(
            "scan_result",
            sa.Enum("VERIFIED", "UNREGISTERED_FLAG", "WEIGHT_MISMATCH", "INVALID_QR", name="scan_result_enum"),
            nullable=False,
        ),
        sa.Column("spot_tax_collected_npr", sa.Numeric(10, 2), nullable=False, server_default="0.00"),
        sa.Column("notes", sa.Text(), nullable=True),
        sa.Column("location", geoalchemy2.types.Geometry(geometry_type="POINT", srid=4326), nullable=True),
        sa.Column("scanned_at", sa.DateTime(timezone=True), server_default=sa.func.now()),
    )
    op.create_index("ix_checkpost_logs_client_uuid", "checkpost_logs", ["client_uuid"])

    op.create_table(
        "wholesale_bids",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("transit_pass_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("transit_passes.id"), nullable=False),
        sa.Column("wholesaler_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("users.id"), nullable=False),
        sa.Column("offered_rate_per_kg", sa.Numeric(10, 2), nullable=False),
        sa.Column("total_bid_npr", sa.Numeric(12, 2), nullable=False),
        sa.Column("status", sa.Enum("PENDING", "ACCEPTED", "COMPLETED", name="bid_status_enum"), nullable=False, server_default="PENDING"),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now()),
    )


def downgrade() -> None:
    op.drop_table("wholesale_bids")
    op.drop_table("checkpost_logs")
    op.drop_table("harvest_entries")
    op.drop_table("transit_passes")
    op.drop_table("farmers")
    op.drop_table("users")
    op.drop_table("municipalities")
    for enum_name in [
        "bid_status_enum",
        "scan_result_enum",
        "crop_grade_enum",
        "crop_type_enum",
        "transit_pass_status_enum",
        "user_role_enum",
    ]:
        op.execute(f"DROP TYPE IF EXISTS {enum_name}")
