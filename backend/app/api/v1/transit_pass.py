from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.rbac import require_roles
from app.db.session import get_db
from app.models import (
    CheckpostLog,
    Farmer,
    HarvestEntry,
    ScanResult,
    TransitPass,
    TransitPassStatus,
    User,
    UserRole,
)
from app.schemas import (
    TransitPassGenerateRequest,
    TransitPassOut,
    TransitPassVerifyRequest,
)
from app.services.qr_service import sign_transit_pass, verify_transit_pass_signature
from app.services.sms_service import build_nepali_harvest_sms, queue_nepali_sms

router = APIRouter(prefix="/passes", tags=["E-Krishi Pass & Check-Post"])


@router.post("/generate", response_model=TransitPassOut, status_code=status.HTTP_201_CREATED)
def generate_pass(
    payload: TransitPassGenerateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(UserRole.OPERATOR)),
) -> TransitPass:
    existing = (
        db.query(TransitPass)
        .filter(
            (TransitPass.client_uuid == payload.client_uuid)
            | (TransitPass.chalani_code == payload.chalani_code)
        )
        .first()
    )
    if existing:
        return existing

    signature = sign_transit_pass(
        payload.chalani_code,
        payload.vehicle_no,
        payload.total_weight_kg,
        payload.municipal_tax_npr,
    )
    transit_pass = TransitPass(
        chalani_code=payload.chalani_code.strip(),
        client_uuid=payload.client_uuid,
        municipality_id=current_user.municipality_id,
        origin_ward=payload.origin_ward,
        operator_id=current_user.id,
        vehicle_no=payload.vehicle_no.strip(),
        driver_name=payload.driver_name.strip(),
        driver_phone=payload.driver_phone.strip(),
        destination_hub=payload.destination_hub.strip(),
        total_weight_kg=payload.total_weight_kg,
        municipal_tax_npr=payload.municipal_tax_npr,
        tax_paid=True,
        hmac_signature=signature,
        status=TransitPassStatus.ISSUED,
        issued_at=datetime.now(timezone.utc),
    )
    db.add(transit_pass)
    db.flush()

    if payload.harvest_client_uuids:
        entries = (
            db.query(HarvestEntry)
            .filter(HarvestEntry.client_uuid.in_(payload.harvest_client_uuids))
            .all()
        )
        for entry in entries:
            entry.transit_pass_id = transit_pass.id
            farmer = db.query(Farmer).filter(Farmer.id == entry.farmer_id).first()
            if farmer:
                sms_msg = build_nepali_harvest_sms(
                    farmer_name_ne=farmer.full_name_ne,
                    crop_type=entry.crop_type.value,
                    net_weight_kg=str(entry.net_weight_kg),
                    total_value_npr=str(entry.total_value_npr),
                    chalani_code=transit_pass.chalani_code,
                    recorded_at_bs=entry.recorded_at_bs,
                )
                queue_nepali_sms(farmer.phone, sms_msg, {"chalani_code": transit_pass.chalani_code})

    db.commit()
    db.refresh(transit_pass)
    return transit_pass


@router.post("/verify")
def verify_pass(
    payload: TransitPassVerifyRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(UserRole.INSPECTOR)),
):
    """Verify QR HMAC-SHA256 signature and log highway check-post action."""
    sig_valid = verify_transit_pass_signature(
        payload.chalani_code,
        payload.vehicle_no,
        payload.total_weight_kg,
        payload.municipal_tax_npr,
        payload.hmac_signature,
    )

    transit_pass = (
        db.query(TransitPass)
        .filter(TransitPass.chalani_code == payload.chalani_code.strip())
        .first()
    )

    if not sig_valid:
        scan_result = ScanResult.INVALID_QR
        if transit_pass:
            transit_pass.status = TransitPassStatus.FLAGGED
    elif not transit_pass:
        scan_result = ScanResult.UNREGISTERED_FLAG
    elif payload.action in ("FLAG", "SPOT_TAX"):
        scan_result = ScanResult.UNREGISTERED_FLAG
        transit_pass.status = TransitPassStatus.FLAGGED
    else:
        scan_result = ScanResult.VERIFIED
        transit_pass.status = TransitPassStatus.VERIFIED_EXIT

    point_wkt = (
        f"SRID=4326;POINT({payload.longitude} {payload.latitude})"
        if payload.latitude is not None and payload.longitude is not None
        else None
    )

    log = CheckpostLog(
        transit_pass_id=transit_pass.id if transit_pass else None,
        inspector_id=current_user.id,
        gate_name=payload.gate_name,
        scan_result=scan_result,
        spot_tax_collected_npr=payload.spot_tax_collected_npr,
        notes=payload.notes,
        location=point_wkt,
        scanned_at=datetime.now(timezone.utc),
    )
    db.add(log)
    db.commit()
    db.refresh(log)

    return {
        "verified": scan_result == ScanResult.VERIFIED,
        "scan_result": scan_result.value,
        "chalani_code": payload.chalani_code,
        "vehicle_no": payload.vehicle_no,
        "total_weight_kg": float(payload.total_weight_kg),
        "municipal_tax_npr": float(payload.municipal_tax_npr),
        "checkpost_log_id": str(log.id),
    }


@router.get("/logs")
def get_checkpost_logs(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(UserRole.INSPECTOR, UserRole.MUNICIPAL_ADMIN)),
):
    logs = (
        db.query(CheckpostLog)
        .order_by(CheckpostLog.scanned_at.desc())
        .limit(50)
        .all()
    )
    return [
        {
            "id": str(l.id),
            "transit_pass_id": str(l.transit_pass_id) if l.transit_pass_id else None,
            "gate_name": l.gate_name,
            "scan_result": l.scan_result.value,
            "spot_tax_collected_npr": float(l.spot_tax_collected_npr),
            "notes": l.notes,
            "scanned_at": l.scanned_at.isoformat(),
        }
        for l in logs
    ]
