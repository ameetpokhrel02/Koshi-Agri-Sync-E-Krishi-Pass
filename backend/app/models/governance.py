import uuid
from datetime import datetime, timezone
from sqlalchemy import DateTime, ForeignKey, JSON, String, Text
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.db.session import Base


DEFAULT_PRIVACY_POLICY_MD = """# Privacy Policy (Nepal Privacy Act, 2075 & Electronic Transactions Act, 2063)

- **Purpose Limitation**: Citizenship, PAN, and phone numbers are collected strictly for farmer verification, municipal transit taxation, and agricultural subsidy eligibility (ISMIS).
- **Data Sovereignty & Retention**: Raw ID photos are processed locally in memory inside Nepal-hosted Docker containers; only salted SHA-256 verification hashes (`id_doc_hash`) and structured text are retained in PostgreSQL. No citizen data is ever sold or transferred outside Nepal.
"""

DEFAULT_TERMS_MD = """# Terms & Conditions (B2G & B2B Governance)

- **Cryptographic Integrity**: Forging, altering, or duplicating QR E-Krishi Passes constitutes municipal revenue fraud under applicable Nepal local government laws.
- **Role Accountability**: Cooperative operators and check-post inspectors are accountable for accurate weight entry and physical verification under their assigned JWT credentials.
"""


class SystemGovernance(Base):
    """Platform maintenance ledger for semantic versions, bug triage, and legal policies."""

    __tablename__ = "system_governance"

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    version_tag: Mapped[str] = mapped_column(
        String(32), default="v1.0.0-mvp", nullable=False
    )
    release_notes: Mapped[str] = mapped_column(
        Text,
        default="Offline PWA (IndexedDB sync), local PaddleOCR Citizenship/PAN/NID KYC, Brevo SMTP OTP, HMAC QR E-Krishi Pass, Check-Post Verifier, and Mayor/CAO Dashboard.",
        nullable=False,
    )
    bug_reports_json: Mapped[list] = mapped_column(
        JSON, default=list, nullable=False
    )
    privacy_policy_md: Mapped[str] = mapped_column(
        Text, default=DEFAULT_PRIVACY_POLICY_MD, nullable=False
    )
    terms_md: Mapped[str] = mapped_column(
        Text, default=DEFAULT_TERMS_MD, nullable=False
    )
    updated_by: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id"), nullable=True
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
    )
