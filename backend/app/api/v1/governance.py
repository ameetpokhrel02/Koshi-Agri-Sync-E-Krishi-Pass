import csv
import io
from fastapi import APIRouter, Depends, Query
from fastapi.responses import StreamingResponse
from reportlab.lib.pagesizes import A4
from reportlab.pdfgen import canvas
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.core.rbac import require_roles
from app.db.session import get_db
from app.models import (
    CheckpostLog,
    Farmer,
    HarvestEntry,
    Municipality,
    TransitPass,
    User,
    UserRole,
)

router = APIRouter(prefix="/governance", tags=["Municipal Governance & Audit"])


@router.get("/dashboard")
def governance_dashboard(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(UserRole.MUNICIPAL_ADMIN)),
):
    """Aggregate Koshi Province municipal KPIs and ward-wise dispatch GeoJSON."""
    total_kg = db.query(func.coalesce(func.sum(TransitPass.total_weight_kg), 0)).scalar()
    total_tax = db.query(func.coalesce(func.sum(TransitPass.municipal_tax_npr), 0)).scalar()
    spot_tax = db.query(
        func.coalesce(func.sum(CheckpostLog.spot_tax_collected_npr), 0)
    ).scalar()
    verified_farmers = db.query(Farmer).filter(Farmer.kyc_verified.is_(True)).count()
    active_passes = db.query(TransitPass).count()
    active_hubs = (
        db.query(User)
        .filter(User.role.in_([UserRole.OPERATOR, UserRole.INSPECTOR]))
        .count()
    )

    # Ward-wise aggregation
    ward_rows = (
        db.query(
            TransitPass.origin_ward,
            func.count(TransitPass.id),
            func.coalesce(func.sum(TransitPass.total_weight_kg), 0),
            func.coalesce(func.sum(TransitPass.municipal_tax_npr), 0),
        )
        .group_by(TransitPass.origin_ward)
        .order_by(TransitPass.origin_ward)
        .all()
    )

    ward_features = []
    # Base coordinates around Laligurans/Dhankuta hill corridor for ward centroids
    for ward_no, pass_count, wt_kg, rev_npr in ward_rows:
        lat = 27.14 + (ward_no * 0.008)
        lng = 87.42 + (ward_no * 0.01)
        ward_features.append(
            {
                "type": "Feature",
                "properties": {
                    "ward_no": ward_no,
                    "pass_count": pass_count,
                    "tonnage_mt": round(float(wt_kg) / 1000.0, 3),
                    "revenue_npr": float(rev_npr),
                },
                "geometry": {
                    "type": "Polygon",
                    "coordinates": [
                        [
                            [lng - 0.006, lat - 0.006],
                            [lng + 0.006, lat - 0.006],
                            [lng + 0.006, lat + 0.006],
                            [lng - 0.006, lat + 0.006],
                            [lng - 0.006, lat - 0.006],
                        ]
                    ],
                },
            }
        )

    recent_passes = (
        db.query(TransitPass)
        .order_by(TransitPass.issued_at.desc())
        .limit(15)
        .all()
    )

    return {
        "kpis": {
            "total_dispatch_mt": round(float(total_kg) / 1000.0, 2),
            "total_revenue_npr": float(total_tax) + float(spot_tax),
            "active_cooperatives_and_gates": active_hubs,
            "verified_farmers": verified_farmers,
            "total_passes": active_passes,
        },
        "ward_geojson": {
            "type": "FeatureCollection",
            "features": ward_features,
        },
        "recent_ledger": [
            {
                "chalani_code": p.chalani_code,
                "origin_ward": p.origin_ward,
                "vehicle_no": p.vehicle_no,
                "destination_hub": p.destination_hub,
                "total_weight_kg": float(p.total_weight_kg),
                "municipal_tax_npr": float(p.municipal_tax_npr),
                "status": p.status.value,
                "issued_at": p.issued_at.isoformat(),
            }
            for p in recent_passes
        ],
    }


@router.get("/export-audit")
def export_audit(
    format: str = Query(default="csv", pattern="^(csv|pdf)$"),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(UserRole.MUNICIPAL_ADMIN)),
):
    """Export sovereign municipal transit tax audit ledger in CSV or PDF."""
    passes = db.query(TransitPass).order_by(TransitPass.issued_at.desc()).all()
    muni = (
        db.query(Municipality)
        .filter(Municipality.id == current_user.municipality_id)
        .first()
    )
    muni_name = muni.name_en if muni else "Koshi Province Municipality"

    if format == "csv":
        output = io.StringIO()
        writer = csv.writer(output)
        writer.writerow(
            [
                "Chalani Code",
                "Origin Ward",
                "Vehicle No",
                "Destination Hub",
                "Total Weight (kg)",
                "Municipal Tax (NPR)",
                "Status",
                "Issued At",
            ]
        )
        for p in passes:
            writer.writerow(
                [
                    p.chalani_code,
                    p.origin_ward,
                    p.vehicle_no,
                    p.destination_hub,
                    str(p.total_weight_kg),
                    str(p.municipal_tax_npr),
                    p.status.value,
                    p.issued_at.isoformat(),
                ]
            )
        output.seek(0)
        return StreamingResponse(
            iter([output.getvalue()]),
            media_type="text/csv",
            headers={"Content-Disposition": "attachment; filename=koshi_audit_ledger.csv"},
        )

    # PDF generation using ReportLab
    buf = io.BytesIO()
    pdf = canvas.Canvas(buf, pagesize=A4)
    pdf.setTitle("Koshi Agri-Sync Municipal Audit Ledger")
    pdf.setFont("Helvetica-Bold", 14)
    pdf.drawString(40, 800, f"Government of Nepal | Koshi Province — {muni_name}")
    pdf.setFont("Helvetica", 10)
    pdf.drawString(40, 782, "Sovereign E-Krishi Pass & Municipal Transit Revenue Audit Ledger")
    pdf.line(40, 774, 555, 774)

    y = 752
    pdf.setFont("Helvetica-Bold", 9)
    pdf.drawString(40, y, "Chalani Code")
    pdf.drawString(135, y, "Ward")
    pdf.drawString(175, y, "Vehicle")
    pdf.drawString(265, y, "Destination")
    pdf.drawString(385, y, "Weight(kg)")
    pdf.drawString(455, y, "Tax(NPR)")
    pdf.drawString(515, y, "Status")
    y -= 16

    pdf.setFont("Helvetica", 8)
    for p in passes[:40]:
        if y < 50:
            pdf.showPage()
            y = 780
        pdf.drawString(40, y, p.chalani_code)
        pdf.drawString(135, y, str(p.origin_ward))
        pdf.drawString(175, y, p.vehicle_no)
        pdf.drawString(265, y, p.destination_hub[:20])
        pdf.drawString(385, y, str(p.total_weight_kg))
        pdf.drawString(455, y, str(p.municipal_tax_npr))
        pdf.drawString(515, y, p.status.value)
        y -= 14

    pdf.save()
    buf.seek(0)
    return StreamingResponse(
        buf,
        media_type="application/pdf",
        headers={"Content-Disposition": "attachment; filename=koshi_audit_ledger.pdf"},
    )
