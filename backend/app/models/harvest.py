import enum
import uuid
from datetime import datetime, timezone
from decimal import Decimal
from sqlalchemy import DateTime, Enum, ForeignKey, Integer, Numeric, String
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.db.session import Base


class CropType(str, enum.Enum):
    CARDAMOM = "CARDAMOM"
    GINGER = "GINGER"
    AKABARE = "AKABARE"
    CABBAGE = "CABBAGE"
    POTATO = "POTATO"
    OTHER = "OTHER"


class CropGrade(str, enum.Enum):
    A = "A"
    B = "B"
    C = "C"


class HarvestEntry(Base):
    """Weighed agricultural harvest lot collected at a cooperative hub."""

    __tablename__ = "harvest_entries"

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    client_uuid: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), unique=True, nullable=False, index=True
    )
    farmer_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("farmers.id"), nullable=False
    )
    operator_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id"), nullable=False
    )
    municipality_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("municipalities.id"), nullable=False
    )
    ward_no: Mapped[int] = mapped_column(Integer, nullable=False)
    crop_type: Mapped[CropType] = mapped_column(
        Enum(CropType, name="crop_type_enum"), nullable=False
    )
    grade: Mapped[CropGrade] = mapped_column(
        Enum(CropGrade, name="crop_grade_enum"), nullable=False
    )
    net_weight_kg: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False)
    rate_per_kg: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False)
    total_value_npr: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False)
    transit_pass_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("transit_passes.id"), nullable=True
    )
    recorded_at_bs: Mapped[str] = mapped_column(String(16), nullable=False)
    recorded_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(timezone.utc)
    )
