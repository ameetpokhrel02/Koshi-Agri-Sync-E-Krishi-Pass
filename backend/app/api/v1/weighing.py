from datetime import datetime, timezone
from decimal import Decimal
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.rbac import require_roles
from app.db.session import get_db
from app.models import Farmer, HarvestEntry, User, UserRole
from app.schemas import HarvestEntryCreate
from app.services.sms_service import build_nepali_harvest_sms, queue_nepali_sms

router = APIRouter(prefix="/weighing", tags=["Cooperative Weighing POS"])


@router.post("/harvest", status_code=status.HTTP_201_CREATED)
def record_harvest(
    payload: HarvestEntryCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(UserRole.OPERATOR)),
):
    existing = (
        db.query(HarvestEntry)
        .filter(HarvestEntry.client_uuid == payload.client_uuid)
        .first()
    )
    if existing:
        return {"id": str(existing.id), "client_uuid": str(existing.client_uuid), "status": "already_synced"}

    farmer = db.query(Farmer).filter(Farmer.id == payload.farmer_id).first()
    if not farmer:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Farmer not found")

    total_value = (payload.net_weight_kg * payload.rate_per_kg).quantize(Decimal("0.01"))
    entry = HarvestEntry(
        client_uuid=payload.client_uuid,
        farmer_id=farmer.id,
        operator_id=current_user.id,
        municipality_id=current_user.municipality_id,
        ward_no=payload.ward_no,
        crop_type=payload.crop_type,
        grade=payload.grade,
        net_weight_kg=payload.net_weight_kg,
        rate_per_kg=payload.rate_per_kg,
        total_value_npr=total_value,
        recorded_at_bs=payload.recorded_at_bs,
        recorded_at=payload.recorded_at or datetime.now(timezone.utc),
    )
    db.add(entry)
    db.commit()
    db.refresh(entry)

    sms_text = build_nepali_harvest_sms(
        farmer_name_ne=farmer.full_name_ne,
        crop_type=payload.crop_type.value,
        net_weight_kg=str(payload.net_weight_kg),
        total_value_npr=str(total_value),
        chalani_code="PENDING-LOAD",
        recorded_at_bs=payload.recorded_at_bs,
    )
    sms_queued = queue_nepali_sms(farmer.phone, sms_text, {"harvest_id": str(entry.id)})

    return {
        "id": str(entry.id),
        "client_uuid": str(entry.client_uuid),
        "total_value_npr": str(entry.total_value_npr),
        "sms_queued": sms_queued,
    }


@router.get("/harvest")
def list_harvests(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(UserRole.OPERATOR, UserRole.MUNICIPAL_ADMIN)),
):
    rows = (
        db.query(HarvestEntry)
        .filter(HarvestEntry.municipality_id == current_user.municipality_id)
        .order_by(HarvestEntry.recorded_at.desc())
        .limit(50)
        .all()
    )
    return [
        {
            "id": str(r.id),
            "client_uuid": str(r.client_uuid),
            "farmer_id": str(r.farmer_id),
            "ward_no": r.ward_no,
            "crop_type": r.crop_type.value,
            "grade": r.grade.value,
            "net_weight_kg": float(r.net_weight_kg),
            "rate_per_kg": float(r.rate_per_kg),
            "total_value_npr": float(r.total_value_npr),
            "recorded_at_bs": r.recorded_at_bs,
            "recorded_at": r.recorded_at.isoformat(),
        }
        for r in rows
    ]
