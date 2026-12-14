import enum
import uuid
from datetime import datetime, timezone
from decimal import Decimal
from sqlalchemy import Boolean, DateTime, Enum, ForeignKey, Integer, Numeric, String, Text
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.db.session import Base


class TransitPassStatus(str, enum.Enum):
    ISSUED = "ISSUED"
    VERIFIED_EXIT = "VERIFIED_EXIT"
    FLAGGED = "FLAGGED"
    DELIVERED = "DELIVERED"


class BidStatus(str, enum.Enum):
    PENDING = "PENDING"
    ACCEPTED = "ACCEPTED"
    COMPLETED = "COMPLETED"


class TransitPass(Base):
    """Cryptographically signed E-Krishi Pass (Digital Chalani) for cargo transit."""

    __tablename__ = "transit_passes"

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    chalani_code: Mapped[str] = mapped_column(
        String(32), unique=True, nullable=False, index=True
    )
    client_uuid: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), unique=True, nullable=False, index=True
    )
    municipality_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("municipalities.id"), nullable=False
    )
    origin_ward: Mapped[int] = mapped_column(Integer, nullable=False)
    operator_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id"), nullable=False
    )
    vehicle_no: Mapped[str] = mapped_column(String(32), nullable=False)
    driver_name: Mapped[str] = mapped_column(String(120), nullable=False)
    driver_phone: Mapped[str] = mapped_column(String(20), nullable=False)
    destination_hub: Mapped[str] = mapped_column(String(120), nullable=False)
    total_weight_kg: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False)
    municipal_tax_npr: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False)
    tax_paid: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    hmac_signature: Mapped[str] = mapped_column(Text, nullable=False)
    status: Mapped[TransitPassStatus] = mapped_column(
        Enum(TransitPassStatus, name="transit_pass_status_enum"),
        default=TransitPassStatus.ISSUED,
        nullable=False,
    )
    issued_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(timezone.utc)
    )


class WholesaleBid(Base):
    """Advance lot reservation or bid placed by a Terai wholesale trader."""

    __tablename__ = "wholesale_bids"

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    transit_pass_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("transit_passes.id"), nullable=False
    )
    wholesaler_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id"), nullable=False
    )
    offered_rate_per_kg: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False)
    total_bid_npr: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False)
    status: Mapped[BidStatus] = mapped_column(
        Enum(BidStatus, name="bid_status_enum"),
        default=BidStatus.PENDING,
        nullable=False,
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(timezone.utc)
    )
