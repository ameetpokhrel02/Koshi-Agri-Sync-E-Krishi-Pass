from datetime import datetime, timezone
from fastapi import APIRouter, Depends
from sqlalchemy.dialects.postgresql import insert as pg_insert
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
from app.schemas import BatchSyncRequest
from app.services.qr_service import sign_transit_pass
from app.services.sms_service import build_nepali_harvest_sms, queue_nepali_sms

router = APIRouter(prefix="/sync", tags=["Offline Batch Sync"])


@router.post("/batch")
def batch_sync(
    payload: BatchSyncRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(UserRole.OPERATOR, UserRole.INSPECTOR)),
):
    """Idempotently sync offline IndexedDB records using client_uuid ON CONFLICT DO NOTHING."""
    is_postgres = db.bind is not None and db.bind.dialect.name == "postgresql"
    synced_counts = {
        "farmers": 0,
        "transit_passes": 0,
        "harvest_entries": 0,
        "checkpost_logs": 0,
    }

    # 1. Sync Farmers (deduplicated by citizenship_no)
    farmer_by_cit: dict[str, Farmer] = {}
    for f in payload.farmers:
        cit = f.citizenship_no.strip()
        existing_f = db.query(Farmer).filter(Farmer.citizenship_no == cit).first()
        if existing_f:
            farmer_by_cit[cit] = existing_f
            continue
        new_f = Farmer(
            full_name_en=f.full_name_en.strip(),
            full_name_ne=f.full_name_ne.strip(),
            citizenship_no=cit,
            pan_no=f.pan_no,
            phone=f.phone.strip(),
            municipality_id=f.municipality_id or current_user.municipality_id,
            ward_no=f.ward_no,
            kyc_verified=f.kyc_verified,
            ocr_confidence=f.ocr_confidence,
            id_doc_hash=f.id_doc_hash,
            created_by=current_user.id,
        )
        db.add(new_f)
        db.flush()
        farmer_by_cit[cit] = new_f
        synced_counts["farmers"] += 1

    # 2. Sync Transit Passes (idempotent on client_uuid)
    pass_by_client_uuid: dict[str, TransitPass] = {}
    for p in payload.transit_passes:
        sig = p.hmac_signature or sign_transit_pass(
            p.chalani_code, p.vehicle_no, p.total_weight_kg, p.municipal_tax_npr
        )
        if is_postgres:
            stmt = (
                pg_insert(TransitPass)
                .values(
                    chalani_code=p.chalani_code.strip(),
                    client_uuid=p.client_uuid,
                    municipality_id=current_user.municipality_id,
                    origin_ward=p.origin_ward,
                    operator_id=current_user.id,
                    vehicle_no=p.vehicle_no.strip(),
                    driver_name=p.driver_name.strip(),
                    driver_phone=p.driver_phone.strip(),
                    destination_hub=p.destination_hub.strip(),
                    total_weight_kg=p.total_weight_kg,
                    municipal_tax_npr=p.municipal_tax_npr,
                    tax_paid=p.tax_paid,
                    hmac_signature=sig,
                    status=TransitPassStatus.ISSUED,
                    issued_at=p.issued_at or datetime.now(timezone.utc),
                )
                .on_conflict_do_nothing(index_elements=["client_uuid"])
            )
            res = db.execute(stmt)
            if res.rowcount:
                synced_counts["transit_passes"] += 1
        else:
            existing_p = (
                db.query(TransitPass)
                .filter(TransitPass.client_uuid == p.client_uuid)
                .first()
            )
            if not existing_p:
                existing_p = TransitPass(
                    chalani_code=p.chalani_code.strip(),
                    client_uuid=p.client_uuid,
                    municipality_id=current_user.municipality_id,
                    origin_ward=p.origin_ward,
                    operator_id=current_user.id,
                    vehicle_no=p.vehicle_no.strip(),
                    driver_name=p.driver_name.strip(),
                    driver_phone=p.driver_phone.strip(),
                    destination_hub=p.destination_hub.strip(),
                    total_weight_kg=p.total_weight_kg,
                    municipal_tax_npr=p.municipal_tax_npr,
                    tax_paid=p.tax_paid,
                    hmac_signature=sig,
                    status=TransitPassStatus.ISSUED,
                    issued_at=p.issued_at or datetime.now(timezone.utc),
                )
                db.add(existing_p)
                db.flush()
                synced_counts["transit_passes"] += 1

        resolved_p = (
            db.query(TransitPass)
            .filter(TransitPass.client_uuid == p.client_uuid)
            .first()
        )
        if resolved_p:
            pass_by_client_uuid[str(p.client_uuid)] = resolved_p

    # 3. Sync Harvest Entries (idempotent on client_uuid)
    for h in payload.harvest_entries:
        farmer_id = h.farmer_id
        if not farmer_id and h.farmer_citizenship_no:
            f_obj = farmer_by_cit.get(h.farmer_citizenship_no.strip()) or (
                db.query(Farmer)
                .filter(Farmer.citizenship_no == h.farmer_citizenship_no.strip())
                .first()
            )
            if f_obj:
                farmer_id = f_obj.id

        if not farmer_id:
            fallback_farmer = db.query(Farmer).first()
            if not fallback_farmer:
                continue
            farmer_id = fallback_farmer.id

        pass_id = None
        if h.transit_pass_client_uuid:
            tp = pass_by_client_uuid.get(str(h.transit_pass_client_uuid)) or (
                db.query(TransitPass)
                .filter(TransitPass.client_uuid == h.transit_pass_client_uuid)
                .first()
            )
            if tp:
                pass_id = tp.id

        if is_postgres:
            stmt = (
                pg_insert(HarvestEntry)
                .values(
                    client_uuid=h.client_uuid,
                    farmer_id=farmer_id,
                    operator_id=current_user.id,
                    municipality_id=current_user.municipality_id,
                    ward_no=h.ward_no,
                    crop_type=h.crop_type,
                    grade=h.grade,
                    net_weight_kg=h.net_weight_kg,
                    rate_per_kg=h.rate_per_kg,
                    total_value_npr=h.total_value_npr,
                    transit_pass_id=pass_id,
                    recorded_at_bs=h.recorded_at_bs,
                    recorded_at=h.recorded_at or datetime.now(timezone.utc),
                )
                .on_conflict_do_nothing(index_elements=["client_uuid"])
            )
            res = db.execute(stmt)
            inserted = bool(res.rowcount)
        else:
            existing_h = (
                db.query(HarvestEntry)
                .filter(HarvestEntry.client_uuid == h.client_uuid)
                .first()
            )
            if existing_h:
                inserted = False
            else:
                db.add(
                    HarvestEntry(
                        client_uuid=h.client_uuid,
                        farmer_id=farmer_id,
                        operator_id=current_user.id,
                        municipality_id=current_user.municipality_id,
                        ward_no=h.ward_no,
                        crop_type=h.crop_type,
                        grade=h.grade,
                        net_weight_kg=h.net_weight_kg,
                        rate_per_kg=h.rate_per_kg,
                        total_value_npr=h.total_value_npr,
                        transit_pass_id=pass_id,
                        recorded_at_bs=h.recorded_at_bs,
                        recorded_at=h.recorded_at or datetime.now(timezone.utc),
                    )
                )
                db.flush()
                inserted = True

        if inserted:
            synced_counts["harvest_entries"] += 1
            farmer = db.query(Farmer).filter(Farmer.id == farmer_id).first()
            if farmer:
                msg = build_nepali_harvest_sms(
                    farmer_name_ne=farmer.full_name_ne,
                    crop_type=h.crop_type.value,
                    net_weight_kg=str(h.net_weight_kg),
                    total_value_npr=str(h.total_value_npr),
                    chalani_code="SYNCED",
                    recorded_at_bs=h.recorded_at_bs,
                )
                queue_nepali_sms(farmer.phone, msg, {"client_uuid": str(h.client_uuid)})

    # 4. Sync Check-post Logs (idempotent on client_uuid)
    for c in payload.checkpost_logs:
        tp = None
        if c.chalani_code:
            tp = (
                db.query(TransitPass)
                .filter(TransitPass.chalani_code == c.chalani_code.strip())
                .first()
            )
            if tp and c.scan_result == ScanResult.VERIFIED:
                tp.status = TransitPassStatus.VERIFIED_EXIT
            elif tp and c.scan_result in (ScanResult.UNREGISTERED_FLAG, ScanResult.INVALID_QR):
                tp.status = TransitPassStatus.FLAGGED

        point_wkt = (
            f"SRID=4326;POINT({c.longitude} {c.latitude})"
            if c.latitude is not None and c.longitude is not None
            else None
        )

        existing_c = (
            db.query(CheckpostLog)
            .filter(CheckpostLog.client_uuid == c.client_uuid)
            .first()
        )
        if not existing_c:
            db.add(
                CheckpostLog(
                    client_uuid=c.client_uuid,
                    transit_pass_id=tp.id if tp else None,
                    inspector_id=current_user.id,
                    gate_name=c.gate_name,
                    scan_result=c.scan_result,
                    spot_tax_collected_npr=c.spot_tax_collected_npr,
                    notes=c.notes,
                    location=point_wkt,
                    scanned_at=c.scanned_at or datetime.now(timezone.utc),
                )
            )
            db.flush()
            synced_counts["checkpost_logs"] += 1

    db.commit()
    return {"status": "synced", "synced": synced_counts}
