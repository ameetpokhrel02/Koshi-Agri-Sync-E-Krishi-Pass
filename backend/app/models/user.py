import enum
import uuid
from datetime import datetime, timezone
from sqlalchemy import Boolean, DateTime, Enum, ForeignKey, Integer, String, Text
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship
from geoalchemy2 import Geometry

from app.db.session import Base


class UserRole(str, enum.Enum):
    OPERATOR = "OPERATOR"
    INSPECTOR = "INSPECTOR"
    MUNICIPAL_ADMIN = "MUNICIPAL_ADMIN"
    WHOLESALER = "WHOLESALER"
    SUPER_ADMIN = "SUPER_ADMIN"


class Municipality(Base):
    """Koshi Province municipality with PostGIS MULTIPOLYGON boundary."""

    __tablename__ = "municipalities"

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    name_en: Mapped[str] = mapped_column(String(120), nullable=False)
    name_ne: Mapped[str] = mapped_column(String(120), nullable=False)
    district_en: Mapped[str] = mapped_column(String(80), nullable=False)
    district_ne: Mapped[str] = mapped_column(String(80), nullable=False)
    province: Mapped[str] = mapped_column(String(40), default="Koshi", nullable=False)
    code: Mapped[str] = mapped_column(String(32), unique=True, nullable=False, index=True)
    boundary: Mapped[object] = mapped_column(
        Geometry("MULTIPOLYGON", srid=4326), nullable=True
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(timezone.utc)
    )

    users = relationship("User", back_populates="municipality")


class User(Base):
    """Authenticated system actor bound to a role and municipality."""

    __tablename__ = "users"

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    full_name_en: Mapped[str] = mapped_column(String(120), nullable=False)
    full_name_ne: Mapped[str] = mapped_column(String(120), nullable=False)
    phone: Mapped[str] = mapped_column(String(20), unique=True, nullable=False, index=True)
    email: Mapped[str | None] = mapped_column(String(160), unique=True, nullable=True, index=True)
    email_verified: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    password_hash: Mapped[str] = mapped_column(String(255), nullable=False)
    role: Mapped[UserRole] = mapped_column(
        Enum(UserRole, name="user_role_enum"), nullable=False
    )
    municipality_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("municipalities.id"), nullable=False
    )
    ward_no: Mapped[int | None] = mapped_column(Integer, nullable=True)
    hub_or_gate_name: Mapped[str | None] = mapped_column(String(160), nullable=True)
    pan_vat_no: Mapped[str | None] = mapped_column(String(32), nullable=True)
    is_verified: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    profile_completed: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    kyc_verified: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    avatar_b64: Mapped[str | None] = mapped_column(Text, nullable=True)
    id_doc_hash: Mapped[str | None] = mapped_column(String(64), nullable=True)
    dob_bs: Mapped[str | None] = mapped_column(String(16), nullable=True)
    gender: Mapped[str | None] = mapped_column(String(16), nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(timezone.utc)
    )

    municipality = relationship("Municipality", back_populates="users")
