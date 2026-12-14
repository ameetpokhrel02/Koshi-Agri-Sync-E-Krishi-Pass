from datetime import datetime
from decimal import Decimal
from typing import Any, Dict, List, Optional
from uuid import UUID
from pydantic import BaseModel, ConfigDict, Field

from app.models import (
    BidStatus,
    CropGrade,
    CropType,
    ScanResult,
    TransitPassStatus,
    UserRole,
)


class LoginRequest(BaseModel):
    email: str | None = Field(default=None, min_length=3, max_length=160)
    phone: str | None = Field(default=None, min_length=7, max_length=20)
    password: str = Field(..., min_length=4)


class SendEmailOtpRequest(BaseModel):
    email: str = Field(..., min_length=5, max_length=160)
    purpose: str = Field(
        default="VERIFY_EMAIL",
        pattern="^(VERIFY_EMAIL|FORGOT_PASSWORD|LOGIN_2FA)$",
    )


class VerifyEmailOtpRequest(BaseModel):
    email: str = Field(..., min_length=5, max_length=160)
    otp: str = Field(..., min_length=6, max_length=6)
    purpose: str = Field(
        default="VERIFY_EMAIL",
        pattern="^(VERIFY_EMAIL|FORGOT_PASSWORD|LOGIN_2FA)$",
    )


class ForgotPasswordRequest(BaseModel):
    email: str = Field(..., min_length=5, max_length=160)


class ResetPasswordRequest(BaseModel):
    email: str = Field(..., min_length=5, max_length=160)
    otp: str = Field(..., min_length=6, max_length=6)
    new_password: str = Field(..., min_length=6)


class VerifyOtpRequest(BaseModel):
    phone: str = Field(..., min_length=7, max_length=20)
    otp: str = Field(..., min_length=4, max_length=8)


class UserProfile(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    full_name_en: str
    full_name_ne: str
    phone: str
    email: Optional[str] = None
    email_verified: bool = False
    profile_completed: bool = False
    kyc_verified: bool = False
    role: UserRole
    municipality_id: UUID
    municipality_name_en: Optional[str] = None
    municipality_name_ne: Optional[str] = None
    ward_no: Optional[int] = None
    hub_or_gate_name: Optional[str] = None
    pan_vat_no: Optional[str] = None


class TokenResponse(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"
    user: UserProfile


class FarmerCreate(BaseModel):
    full_name_en: str
    full_name_ne: str
    citizenship_no: str
    pan_no: Optional[str] = None
    phone: str
    municipality_id: Optional[UUID] = None
    ward_no: int = Field(..., ge=1, le=35)
    kyc_verified: bool = True
    ocr_confidence: float = 0.95
    id_doc_hash: Optional[str] = None


class FarmerOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    full_name_en: str
    full_name_ne: str
    citizenship_no: str
    pan_no: Optional[str]
    phone: str
    municipality_id: UUID
    ward_no: int
    kyc_verified: bool
    ocr_confidence: float


class HarvestEntryCreate(BaseModel):
    client_uuid: UUID
    farmer_id: UUID
    ward_no: int = Field(..., ge=1, le=35)
    crop_type: CropType
    grade: CropGrade
    net_weight_kg: Decimal = Field(..., gt=0)
    rate_per_kg: Decimal = Field(..., gt=0)
    recorded_at_bs: str = "2083-08-28"
    recorded_at: Optional[datetime] = None


class TransitPassGenerateRequest(BaseModel):
    client_uuid: UUID
    chalani_code: str
    origin_ward: int = Field(..., ge=1, le=35)
    vehicle_no: str
    driver_name: str
    driver_phone: str
    destination_hub: str
    total_weight_kg: Decimal = Field(..., gt=0)
    municipal_tax_npr: Decimal = Field(..., ge=0)
    harvest_client_uuids: List[UUID] = Field(default_factory=list)


class TransitPassVerifyRequest(BaseModel):
    chalani_code: str
    vehicle_no: str
    total_weight_kg: Decimal
    municipal_tax_npr: Decimal
    hmac_signature: str
    gate_name: str = "Bhedetar Exit Gate #1"
    action: str = Field(default="APPROVE_EXIT", pattern="^(APPROVE_EXIT|FLAG|SPOT_TAX)$")
    spot_tax_collected_npr: Decimal = Decimal("0.00")
    notes: Optional[str] = None
    latitude: Optional[float] = None
    longitude: Optional[float] = None


class TransitPassOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    chalani_code: str
    client_uuid: UUID
    municipality_id: UUID
    origin_ward: int
    vehicle_no: str
    driver_name: str
    driver_phone: str
    destination_hub: str
    total_weight_kg: Decimal
    municipal_tax_npr: Decimal
    tax_paid: bool
    hmac_signature: str
    status: TransitPassStatus
    issued_at: datetime


class SyncFarmerItem(BaseModel):
    id: Optional[UUID] = None
    full_name_en: str
    full_name_ne: str
    citizenship_no: str
    pan_no: Optional[str] = None
    phone: str
    municipality_id: Optional[UUID] = None
    ward_no: int = 3
    kyc_verified: bool = True
    ocr_confidence: float = 0.9
    id_doc_hash: Optional[str] = None


class SyncHarvestItem(BaseModel):
    client_uuid: UUID
    farmer_id: Optional[UUID] = None
    farmer_citizenship_no: Optional[str] = None
    ward_no: int
    crop_type: CropType
    grade: CropGrade
    net_weight_kg: Decimal
    rate_per_kg: Decimal
    total_value_npr: Decimal
    transit_pass_client_uuid: Optional[UUID] = None
    recorded_at_bs: str = "2083-08-28"
    recorded_at: Optional[datetime] = None


class SyncPassItem(BaseModel):
    client_uuid: UUID
    chalani_code: str
    origin_ward: int
    vehicle_no: str
    driver_name: str
    driver_phone: str
    destination_hub: str
    total_weight_kg: Decimal
    municipal_tax_npr: Decimal
    tax_paid: bool = True
    hmac_signature: Optional[str] = None
    issued_at: Optional[datetime] = None


class SyncCheckpostItem(BaseModel):
    client_uuid: UUID
    chalani_code: Optional[str] = None
    gate_name: str
    scan_result: ScanResult
    spot_tax_collected_npr: Decimal = Decimal("0.00")
    notes: Optional[str] = None
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    scanned_at: Optional[datetime] = None


class BatchSyncRequest(BaseModel):
    farmers: List[SyncFarmerItem] = Field(default_factory=list)
    transit_passes: List[SyncPassItem] = Field(default_factory=list)
    harvest_entries: List[SyncHarvestItem] = Field(default_factory=list)
    checkpost_logs: List[SyncCheckpostItem] = Field(default_factory=list)


class WholesaleBidCreate(BaseModel):
    transit_pass_id: UUID
    offered_rate_per_kg: Decimal = Field(..., gt=0)


class WholesaleBidOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    transit_pass_id: UUID
    wholesaler_id: UUID
    offered_rate_per_kg: Decimal
    total_bid_npr: Decimal
    status: BidStatus
    created_at: datetime
