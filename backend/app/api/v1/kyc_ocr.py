from typing import List, Optional
from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, UploadFile, status
from sqlalchemy.orm import Session

from app.core.rbac import require_roles
from app.db.session import get_db
from app.models import Farmer, Municipality, User, UserRole
from app.schemas import FarmerCreate, FarmerOut
from app.services.email_service import send_governance_onboarding_alert
from app.services.ocr_service import extract_id_fields

router = APIRouter(prefix="/kyc", tags=["Sovereign KYC & Local OCR"])


@router.post("/extract-id")
async def extract_id(
    file: UploadFile = File(...),
    doc_type: str = Form(default="CITIZENSHIP"),
    current_user: User = Depends(require_roles(UserRole.OPERATOR, UserRole.MUNICIPAL_ADMIN)),
):
    """Run local OpenCV + PaddleOCR extraction on Nepali Citizenship/PAN/NID."""
    raw_bytes = await file.read()
    if not raw_bytes:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Empty image upload",
        )
    try:
        result = extract_id_fields(raw_bytes, doc_type=doc_type)
        return {"sovereign_local_ocr": True, "extracted": result}
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc))
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Local OCR processing failed: {exc}",
        )


@router.post("/auto-complete-profile")
async def auto_complete_profile(
    file: UploadFile = File(...),
    doc_type: str = Form(default="CITIZENSHIP"),
    target_role: str = Form(default="FARMER"),
    phone: Optional[str] = Form(default=None),
    db: Session = Depends(get_db),
    current_user: User = Depends(
        require_roles(
            UserRole.OPERATOR,
            UserRole.INSPECTOR,
            UserRole.MUNICIPAL_ADMIN,
            UserRole.WHOLESALER,
        )
    ),
):
    """Single-Document OCR Zero-Click Profile Completion with 90% confidence gate."""
    raw_bytes = await file.read()
    if not raw_bytes:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Empty image upload")

    try:
        extracted = extract_id_fields(raw_bytes, doc_type=doc_type)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc))
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Local OCR processing failed: {exc}",
        )

    # Spatial Location Auto-Binding against Koshi municipalities
    muni_query = extracted.get("municipality", "").split()[0]
    muni = (
        db.query(Municipality)
        .filter(Municipality.name_en.ilike(f"%{muni_query}%"))
        .first()
    )
    municipality_id = muni.id if muni else current_user.municipality_id
    auto_completed = bool(extracted.get("auto_completed", False))

    saved_profile_id: Optional[str] = None
    if target_role == "FARMER" and auto_completed and extracted.get("citizenship_no"):
        cit = extracted["citizenship_no"]
        farmer = db.query(Farmer).filter(Farmer.citizenship_no == cit).first()
        if not farmer:
            farmer = Farmer(
                full_name_en=extracted["full_name_en"] or "Verified Farmer",
                full_name_ne=extracted["full_name_ne"] or "प्रमाणित किसान",
                citizenship_no=cit,
                pan_no=extracted.get("pan_no") or None,
                phone=phone or current_user.phone,
                municipality_id=municipality_id,
                ward_no=int(extracted.get("ward_no") or 3),
                kyc_verified=True,
                profile_completed=True,
                ocr_confidence=float(extracted.get("overall_confidence") or 0.92),
                id_doc_hash=extracted.get("id_doc_hash"),
                avatar_b64=extracted.get("avatar_b64"),
                dob_bs=extracted.get("dob_bs") or None,
                gender=extracted.get("gender") or None,
                created_by=current_user.id,
            )
            db.add(farmer)
            db.commit()
            db.refresh(farmer)
        saved_profile_id = str(farmer.id)
    elif target_role in ("OPERATOR", "INSPECTOR", "WHOLESALER") and auto_completed:
        current_user.full_name_en = extracted["full_name_en"] or current_user.full_name_en
        current_user.full_name_ne = extracted["full_name_ne"] or current_user.full_name_ne
        current_user.municipality_id = municipality_id
        current_user.ward_no = int(extracted.get("ward_no") or current_user.ward_no or 3)
        current_user.pan_vat_no = extracted.get("pan_no") or current_user.pan_vat_no
        current_user.id_doc_hash = extracted.get("id_doc_hash")
        current_user.avatar_b64 = extracted.get("avatar_b64")
        current_user.dob_bs = extracted.get("dob_bs") or None
        current_user.gender = extracted.get("gender") or None
        current_user.profile_completed = True
        current_user.kyc_verified = True
        db.commit()
        saved_profile_id = str(current_user.id)

        # Template 3 Governance Alert to Municipal Admin
        if target_role in ("OPERATOR", "WHOLESALER"):
            admin_user = (
                db.query(User)
                .filter(
                    User.role == UserRole.MUNICIPAL_ADMIN,
                    User.municipality_id == municipality_id,
                    User.email.isnot(None),
                )
                .first()
            )
            if admin_user and admin_user.email:
                send_governance_onboarding_alert(
                    admin_email=admin_user.email,
                    actor_name=current_user.full_name_en,
                    actor_role=target_role,
                    municipality_name=muni.name_en if muni else "Laligurans Municipality",
                )

    return {
        "sovereign_local_ocr": True,
        "auto_completed": auto_completed,
        "profile_completed": auto_completed,
        "kyc_verified": auto_completed,
        "municipality_id": str(municipality_id),
        "saved_profile_id": saved_profile_id,
        "extracted": extracted,
    }


@router.post("/farmers", response_model=FarmerOut, status_code=status.HTTP_201_CREATED)
def register_farmer(
    payload: FarmerCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(UserRole.OPERATOR, UserRole.MUNICIPAL_ADMIN)),
) -> Farmer:
    existing = (
        db.query(Farmer)
        .filter(Farmer.citizenship_no == payload.citizenship_no.strip())
        .first()
    )
    if existing:
        return existing

    farmer = Farmer(
        full_name_en=payload.full_name_en.strip(),
        full_name_ne=payload.full_name_ne.strip(),
        citizenship_no=payload.citizenship_no.strip(),
        pan_no=payload.pan_no,
        phone=payload.phone.strip(),
        municipality_id=payload.municipality_id or current_user.municipality_id,
        ward_no=payload.ward_no,
        kyc_verified=payload.kyc_verified,
        profile_completed=payload.kyc_verified,
        ocr_confidence=payload.ocr_confidence,
        id_doc_hash=payload.id_doc_hash,
        created_by=current_user.id,
    )
    db.add(farmer)
    db.commit()
    db.refresh(farmer)
    return farmer


@router.get("/farmers", response_model=List[FarmerOut])
def list_farmers(
    q: Optional[str] = Query(default=None),
    db: Session = Depends(get_db),
    current_user: User = Depends(
        require_roles(UserRole.OPERATOR, UserRole.MUNICIPAL_ADMIN)
    ),
) -> List[Farmer]:
    query = db.query(Farmer).filter(Farmer.municipality_id == current_user.municipality_id)
    if q:
        like = f"%{q.strip()}%"
        query = query.filter(
            (Farmer.full_name_en.ilike(like))
            | (Farmer.phone.ilike(like))
            | (Farmer.citizenship_no.ilike(like))
        )
    return query.order_by(Farmer.created_at.desc()).limit(100).all()
