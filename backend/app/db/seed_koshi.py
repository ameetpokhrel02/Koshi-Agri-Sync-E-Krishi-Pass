import uuid
from decimal import Decimal
from datetime import datetime, timezone
from sqlalchemy.orm import Session

from app.core.security import hash_password
from app.db.session import Base, SessionLocal, engine
from app.models import (
    CropGrade,
    CropType,
    Farmer,
    HarvestEntry,
    Municipality,
    TransitPass,
    TransitPassStatus,
    User,
    UserRole,
)
from app.services.qr_service import sign_transit_pass


MUNICIPALITIES_DATA = [
    {
        "code": "KSH-THR-LAL",
        "name_en": "Laligurans Municipality",
        "name_ne": "लालीगुराँस नगरपालिका",
        "district_en": "Terhathum",
        "district_ne": "तेह्रथुम",
        "wkt": "MULTIPOLYGON(((87.40 27.12, 87.48 27.12, 87.48 27.19, 87.40 27.19, 87.40 27.12)))",
    },
    {
        "code": "KSH-DHK-DHK",
        "name_en": "Dhankuta Municipality",
        "name_ne": "धनकुटा नगरपालिका",
        "district_en": "Dhankuta",
        "district_ne": "धनकुटा",
        "wkt": "MULTIPOLYGON(((87.30 26.95, 87.38 26.95, 87.38 27.02, 87.30 27.02, 87.30 26.95)))",
    },
    {
        "code": "KSH-ILM-ILM",
        "name_en": "Ilam Municipality",
        "name_ne": "इलाम नगरपालिका",
        "district_en": "Ilam",
        "district_ne": "इलाम",
        "wkt": "MULTIPOLYGON(((87.88 26.88, 87.96 26.88, 87.96 26.95, 87.88 26.95, 87.88 26.88)))",
    },
    {
        "code": "KSH-SUN-ITH",
        "name_en": "Itahari Sub-Metropolitan City",
        "name_ne": "इटहरी उपमहानगरपालिका",
        "district_en": "Sunsari",
        "district_ne": "सुनसरी",
        "wkt": "MULTIPOLYGON(((87.24 26.64, 87.31 26.64, 87.31 26.70, 87.24 26.70, 87.24 26.64)))",
    },
    {
        "code": "KSH-SUN-DHR",
        "name_en": "Dharan Sub-Metropolitan City",
        "name_ne": "धरान उपमहानगरपालिका",
        "district_en": "Sunsari",
        "district_ne": "सुनसरी",
        "wkt": "MULTIPOLYGON(((87.25 26.78, 87.32 26.78, 87.32 26.85, 87.25 26.85, 87.25 26.78)))",
    },
    {
        "code": "KSH-MOR-BRT",
        "name_en": "Biratnagar Metropolitan City",
        "name_ne": "विराटनगर महानगरपालिका",
        "district_en": "Morang",
        "district_ne": "मोरङ",
        "wkt": "MULTIPOLYGON(((87.24 26.42, 87.31 26.42, 87.31 26.50, 87.24 26.50, 87.24 26.42)))",
    },
    {
        "code": "KSH-JHP-BTM",
        "name_en": "Birtamode Municipality",
        "name_ne": "बिर्तामोड नगरपालिका",
        "district_en": "Jhapa",
        "district_ne": "झापा",
        "wkt": "MULTIPOLYGON(((87.95 26.61, 88.03 26.61, 88.03 26.67, 87.95 26.67, 87.95 26.61)))",
    },
]


def seed_koshi(db: Session) -> None:
    """Idempotently seed Koshi Province municipalities, demo users, farmers, and sample passes."""
    muni_map: dict[str, Municipality] = {}
    for m in MUNICIPALITIES_DATA:
        existing = db.query(Municipality).filter(Municipality.code == m["code"]).first()
        if not existing:
            existing = Municipality(
                code=m["code"],
                name_en=m["name_en"],
                name_ne=m["name_ne"],
                district_en=m["district_en"],
                district_ne=m["district_ne"],
                province="Koshi",
                boundary=f"SRID=4326;{m['wkt']}",
            )
            db.add(existing)
            db.flush()
        muni_map[m["code"]] = existing

    laligurans = muni_map["KSH-THR-LAL"]
    dhankuta = muni_map["KSH-DHK-DHK"]
    dharan = muni_map["KSH-SUN-DHR"]

    demo_users = [
        {
            "phone": "9800000001",
            "email": "operator.laligurans@agrisync.koshi.gov.np",
            "full_name_en": "Sita Gurung",
            "full_name_ne": "सीता गुरुङ",
            "role": UserRole.OPERATOR,
            "municipality_id": laligurans.id,
            "ward_no": 3,
            "hub_or_gate_name": "Basantapur Krishi Sahakari",
            "pan_vat_no": None,
        },
        {
            "phone": "9800000002",
            "email": "inspector.bhedetar@agrisync.koshi.gov.np",
            "full_name_en": "Bikram Limbu",
            "full_name_ne": "विक्रम लिम्बू",
            "role": UserRole.INSPECTOR,
            "municipality_id": dhankuta.id,
            "ward_no": 6,
            "hub_or_gate_name": "Bhedetar Exit Gate #1",
            "pan_vat_no": None,
        },
        {
            "phone": "9800000003",
            "email": "admin.laligurans@koshi.gov.np",
            "full_name_en": "Ramesh Adhikari",
            "full_name_ne": "रमेश अधिकारी",
            "role": UserRole.MUNICIPAL_ADMIN,
            "municipality_id": laligurans.id,
            "ward_no": None,
            "hub_or_gate_name": "Laligurans Municipal Office",
            "pan_vat_no": None,
        },
        {
            "phone": "9800000004",
            "email": "trader@koshiagro.com.np",
            "full_name_en": "Koshi Agro Traders",
            "full_name_ne": "कोशी एग्रो ट्रेडर्स",
            "role": UserRole.WHOLESALER,
            "municipality_id": dharan.id,
            "ward_no": 13,
            "hub_or_gate_name": "Dharan Krishi Upaj Bazar",
            "pan_vat_no": "604521890",
        },
        {
            "phone": "9800000005",
            "email": "superadmin@agrisync.koshi.gov.np",
            "full_name_en": "Koshi System Admin",
            "full_name_ne": "कोशी सिस्टम एडमिन",
            "role": UserRole.SUPER_ADMIN,
            "municipality_id": laligurans.id,
            "ward_no": None,
            "hub_or_gate_name": "Koshi Provincial IT & Governance Hub",
            "pan_vat_no": None,
        },
    ]

    user_map: dict[UserRole, User] = {}
    default_pw_hash = hash_password("Koshi@2083")
    for u in demo_users:
        existing_u = db.query(User).filter(User.phone == u["phone"]).first()
        if not existing_u:
            existing_u = User(
                full_name_en=u["full_name_en"],
                full_name_ne=u["full_name_ne"],
                phone=u["phone"],
                email=u["email"],
                email_verified=True,
                password_hash=default_pw_hash,
                role=u["role"],
                municipality_id=u["municipality_id"],
                ward_no=u["ward_no"],
                hub_or_gate_name=u["hub_or_gate_name"],
                pan_vat_no=u["pan_vat_no"],
                is_verified=True,
                profile_completed=True,
                kyc_verified=True,
            )
            db.add(existing_u)
            db.flush()
        user_map[u["role"]] = existing_u

    operator = user_map[UserRole.OPERATOR]

    # Seed sample farmer
    farmer = db.query(Farmer).filter(Farmer.citizenship_no == "11-01-76-04321").first()
    if not farmer:
        farmer = Farmer(
            full_name_en="Harka Bahadur Tamang",
            full_name_ne="हर्क बहादुर तामाङ",
            citizenship_no="11-01-76-04321",
            pan_no="104523891",
            phone="9842012345",
            municipality_id=laligurans.id,
            ward_no=3,
            kyc_verified=True,
            ocr_confidence=0.96,
            id_doc_hash="e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
            created_by=operator.id,
        )
        db.add(farmer)
        db.flush()

    # Seed sample transit pass + harvest entry
    existing_pass = (
        db.query(TransitPass).filter(TransitPass.chalani_code == "KSH-2083-0894").first()
    )
    if not existing_pass:
        total_wt = Decimal("245.50")
        tax_npr = Decimal("2455.00")
        sig = sign_transit_pass("KSH-2083-0894", "Ko 1 Kha 4521", str(total_wt), str(tax_npr))
        existing_pass = TransitPass(
            chalani_code="KSH-2083-0894",
            client_uuid=uuid.uuid5(uuid.NAMESPACE_DNS, "KSH-2083-0894"),
            municipality_id=laligurans.id,
            origin_ward=3,
            operator_id=operator.id,
            vehicle_no="Ko 1 Kha 4521",
            driver_name="Dipendra Rai",
            driver_phone="9812345678",
            destination_hub="Dharan Krishi Bazar",
            total_weight_kg=total_wt,
            municipal_tax_npr=tax_npr,
            tax_paid=True,
            hmac_signature=sig,
            status=TransitPassStatus.ISSUED,
            issued_at=datetime.now(timezone.utc),
        )
        db.add(existing_pass)
        db.flush()

        harvest = HarvestEntry(
            client_uuid=uuid.uuid5(uuid.NAMESPACE_DNS, "HARVEST-2083-0894-1"),
            farmer_id=farmer.id,
            operator_id=operator.id,
            municipality_id=laligurans.id,
            ward_no=3,
            crop_type=CropType.CARDAMOM,
            grade=CropGrade.A,
            net_weight_kg=total_wt,
            rate_per_kg=Decimal("1980.00"),
            total_value_npr=Decimal("486090.00"),
            transit_pass_id=existing_pass.id,
            recorded_at_bs="2083-08-28",
        )
        db.add(harvest)

    db.commit()


if __name__ == "__main__":
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        seed_koshi(db)
        print("Seeded Koshi Agri-Sync reference data successfully.")
    finally:
        db.close()
