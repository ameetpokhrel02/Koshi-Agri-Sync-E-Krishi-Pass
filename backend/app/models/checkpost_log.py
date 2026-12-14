import enum
import uuid
from datetime import datetime, timezone
from decimal import Decimal
from sqlalchemy import DateTime, Enum, ForeignKey, Numeric, String, Text
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column
from geoalchemy2 import Geometry

from app.db.session import Base


class ScanResult(str, enum.Enum):
    VERIFIED = "VERIFIED"
    UNREGISTERED_FLAG = "UNREGISTERED_FLAG"
    WEIGHT_MISMATCH = "WEIGHT_MISMATCH"
    INVALID_QR = "INVALID_QR"


class CheckpostLog(Base):
    """Highway check-post inspection and spot-tax verification log."""

    __tablename__ = "checkpost_logs"

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    client_uuid: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), unique=True, nullable=True, index=True
    )
    transit_pass_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("transit_passes.id"), nullable=True
    )
    inspector_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id"), nullable=False
    )
    gate_name: Mapped[str] = mapped_column(String(120), nullable=False)
    scan_result: Mapped[ScanResult] = mapped_column(
        Enum(ScanResult, name="scan_result_enum"), nullable=False
    )
    spot_tax_collected_npr: Mapped[Decimal] = mapped_column(
        Numeric(10, 2), default=Decimal("0.00"), nullable=False
    )
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    location: Mapped[object] = mapped_column(
        Geometry("POINT", srid=4326), nullable=True
    )
    scanned_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(timezone.utc)
    )
