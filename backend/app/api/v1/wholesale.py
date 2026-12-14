from decimal import Decimal
from typing import List
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.rbac import require_roles
from app.db.session import get_db
from app.models import (
    HarvestEntry,
    Municipality,
    TransitPass,
    TransitPassStatus,
    User,
    UserRole,
    WholesaleBid,
)
from app.schemas import WholesaleBidCreate, WholesaleBidOut

router = APIRouter(prefix="/wholesale", tags=["Terai Wholesale Mandi"])


@router.get("/live-feed")
def get_live_feed(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(UserRole.WHOLESALER, UserRole.MUNICIPAL_ADMIN)),
):
    """Stream active ISSUED and VERIFIED_EXIT hill shipments heading to Terai hubs."""
    passes = (
        db.query(TransitPass)
        .filter(
            TransitPass.status.in_(
                [TransitPassStatus.ISSUED, TransitPassStatus.VERIFIED_EXIT]
            )
        )
        .order_by(TransitPass.issued_at.desc())
        .limit(50)
        .all()
    )

    feed = []
    for p in passes:
        muni = db.query(Municipality).filter(Municipality.id == p.municipality_id).first()
        harvests = (
            db.query(HarvestEntry)
            .filter(HarvestEntry.transit_pass_id == p.id)
            .all()
        )
        primary_crop = harvests[0].crop_type.value if harvests else "CARDAMOM"
        primary_grade = harvests[0].grade.value if harvests else "A"
        bids_count = (
            db.query(WholesaleBid)
            .filter(WholesaleBid.transit_pass_id == p.id)
            .count()
        )
        feed.append(
            {
                "id": str(p.id),
                "chalani_code": p.chalani_code,
                "origin_municipality_en": muni.name_en if muni else "Laligurans Municipality",
                "origin_municipality_ne": muni.name_ne if muni else "लालीगुराँस नगरपालिका",
                "origin_ward": p.origin_ward,
                "vehicle_no": p.vehicle_no,
                "destination_hub": p.destination_hub,
                "crop_type": primary_crop,
                "grade": primary_grade,
                "total_weight_kg": float(p.total_weight_kg),
                "municipal_tax_npr": float(p.municipal_tax_npr),
                "status": p.status.value,
                "eta_hours": 3 if p.status == TransitPassStatus.VERIFIED_EXIT else 5,
                "bids_count": bids_count,
                "issued_at": p.issued_at.isoformat(),
            }
        )
    return {"items": feed}


@router.post("/bid", response_model=WholesaleBidOut, status_code=status.HTTP_201_CREATED)
def place_bid(
    payload: WholesaleBidCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(UserRole.WHOLESALER)),
) -> WholesaleBid:
    transit_pass = (
        db.query(TransitPass)
        .filter(TransitPass.id == payload.transit_pass_id)
        .first()
    )
    if not transit_pass:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Transit pass not found"
        )

    total_bid = (transit_pass.total_weight_kg * payload.offered_rate_per_kg).quantize(
        Decimal("0.01")
    )
    bid = WholesaleBid(
        transit_pass_id=transit_pass.id,
        wholesaler_id=current_user.id,
        offered_rate_per_kg=payload.offered_rate_per_kg,
        total_bid_npr=total_bid,
    )
    db.add(bid)
    db.commit()
    db.refresh(bid)
    return bid


@router.get("/bids", response_model=List[WholesaleBidOut])
def list_my_bids(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(UserRole.WHOLESALER)),
) -> List[WholesaleBid]:
    return (
        db.query(WholesaleBid)
        .filter(WholesaleBid.wholesaler_id == current_user.id)
        .order_by(WholesaleBid.created_at.desc())
        .limit(50)
        .all()
    )
