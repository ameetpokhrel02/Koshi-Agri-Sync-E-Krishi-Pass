import uuid
from datetime import datetime, timezone
from typing import Literal, Optional
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.core.rbac import get_current_user, require_roles
from app.db.session import get_db
from app.models import Municipality, SystemGovernance, User, UserRole

router = APIRouter(tags=["Super-Admin & System Governance"])


class BugReportCreate(BaseModel):
    title: str = Field(..., min_length=3, max_length=160)
    description: str = Field(..., min_length=5, max_length=2000)
    severity: Literal["P0", "P1", "P2"] = "P1"
    app_version: str = "v1.0.0-mvp"
    online_state: bool = True
    queued_count: int = 0


class BugStatusUpdate(BaseModel):
    status: Literal["Open", "In Progress", "Fixed"]
    fixed_in_version: Optional[str] = None


class LegalUpdateRequest(BaseModel):
    version_tag: Optional[str] = None
    release_notes: Optional[str] = None
    privacy_policy_md: Optional[str] = None
    terms_md: Optional[str] = None


def _get_or_create_gov(db: Session) -> SystemGovernance:
    gov = db.query(SystemGovernance).first()
    if not gov:
        gov = SystemGovernance()
        db.add(gov)
        db.commit()
        db.refresh(gov)
    return gov


@router.get("/system/governance")
def get_public_governance(db: Session = Depends(get_db)):
    """Return active semantic version, Privacy Policy, and Terms & Conditions."""
    gov = _get_or_create_gov(db)
    return {
        "version_tag": gov.version_tag,
        "release_notes": gov.release_notes,
        "privacy_policy_md": gov.privacy_policy_md,
        "terms_md": gov.terms_md,
        "updated_at": gov.updated_at.isoformat() if gov.updated_at else None,
    }


@router.post("/system/bug-report", status_code=status.HTTP_201_CREATED)
def submit_bug_report(
    payload: BugReportCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """In-App Report Issue drawer endpoint for all authenticated roles."""
    gov = _get_or_create_gov(db)
    reports = list(gov.bug_reports_json or [])
    bug = {
        "id": str(uuid.uuid4())[:8],
        "title": payload.title.strip(),
        "description": payload.description.strip(),
        "severity": payload.severity,
        "status": "Open",
        "reported_by_role": current_user.role.value,
        "municipality_id": str(current_user.municipality_id),
        "app_version": payload.app_version,
        "online_state": payload.online_state,
        "queued_count": payload.queued_count,
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    reports.insert(0, bug)
    gov.bug_reports_json = reports
    db.commit()
    return {"status": "submitted", "bug": bug}


@router.get("/super-admin/overview")
def super_admin_overview(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(UserRole.SUPER_ADMIN, UserRole.MUNICIPAL_ADMIN)),
):
    """Super-Admin Control Plane overview: health, municipalities, bugs, and versions."""
    gov = _get_or_create_gov(db)
    muni_count = db.query(Municipality).count()
    user_count = db.query(User).count()
    return {
        "health": {
            "fastapi": "healthy",
            "postgres_postgis": "healthy",
            "paddleocr_local": "cached_offline",
            "municipalities_onboarded": muni_count,
            "total_users": user_count,
        },
        "version_tag": gov.version_tag,
        "release_notes": gov.release_notes,
        "bug_reports": gov.bug_reports_json or [],
        "privacy_policy_md": gov.privacy_policy_md,
        "terms_md": gov.terms_md,
    }


@router.patch("/super-admin/bug-report/{bug_id}")
def triage_bug_report(
    bug_id: str,
    payload: BugStatusUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(UserRole.SUPER_ADMIN, UserRole.MUNICIPAL_ADMIN)),
):
    gov = _get_or_create_gov(db)
    reports = list(gov.bug_reports_json or [])
    updated = None
    for b in reports:
        if b.get("id") == bug_id:
            b["status"] = payload.status
            if payload.fixed_in_version:
                b["fixed_in_version"] = payload.fixed_in_version
            updated = b
            break
    if not updated:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Bug report not found")
    gov.bug_reports_json = reports
    gov.updated_by = current_user.id
    db.commit()
    return {"status": "updated", "bug": updated}


@router.put("/super-admin/legal")
def update_legal_and_version(
    payload: LegalUpdateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(UserRole.SUPER_ADMIN, UserRole.MUNICIPAL_ADMIN)),
):
    gov = _get_or_create_gov(db)
    if payload.version_tag is not None:
        gov.version_tag = payload.version_tag
    if payload.release_notes is not None:
        gov.release_notes = payload.release_notes
    if payload.privacy_policy_md is not None:
        gov.privacy_policy_md = payload.privacy_policy_md
    if payload.terms_md is not None:
        gov.terms_md = payload.terms_md
    gov.updated_by = current_user.id
    db.commit()
    return {"status": "updated", "version_tag": gov.version_tag}
