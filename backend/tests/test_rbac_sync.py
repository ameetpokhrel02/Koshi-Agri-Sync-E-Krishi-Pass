import uuid
from decimal import Decimal
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, event
from sqlalchemy.dialects.sqlite.base import SQLiteTypeCompiler
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

# Allow GeoAlchemy2 Geometry columns to compile cleanly in in-memory SQLite tests
from geoalchemy2 import Geometry
Geometry.get_col_spec = lambda self, **kw: "TEXT"

import geoalchemy2.admin as _ga2_admin
_noop_dialect = type(
    "_NoopGeoDialect",
    (),
    {
        "before_create": staticmethod(lambda *a, **kw: None),
        "after_create": staticmethod(lambda *a, **kw: None),
        "before_drop": staticmethod(lambda *a, **kw: None),
        "after_drop": staticmethod(lambda *a, **kw: None),
    },
)()
_ga2_admin.select_dialect = lambda *args, **kwargs: _noop_dialect

from app.core.security import create_access_token, hash_password
from app.db.session import Base, get_db
from app.main import app
from app.models import Municipality, User, UserRole
from app.services.email_service import (
    _MEM_RATE_LIMIT,
    dispatch_email_otp,
    verify_email_otp_code,
)
from app.services.ocr_service import evaluate_confidence_gate
from app.services.qr_service import sign_transit_pass, verify_transit_pass_signature

SQLALCHEMY_TEST_URL = "sqlite:///:memory:"
test_engine = create_engine(
    SQLALCHEMY_TEST_URL,
    connect_args={"check_same_thread": False},
    poolclass=StaticPool,
)


@event.listens_for(test_engine, "connect")
def _register_sqlite_geo_stubs(dbapi_connection, _connection_record):
    dbapi_connection.create_function("RecoverGeometryColumn", 5, lambda *a: 1)
    dbapi_connection.create_function("DiscardGeometryColumn", 2, lambda *a: 1)
    dbapi_connection.create_function("CreateSpatialIndex", 2, lambda *a: 1)
    dbapi_connection.create_function("DisableSpatialIndex", 2, lambda *a: 1)
    dbapi_connection.create_function("GeomFromEWKT", 1, lambda x: x)
    dbapi_connection.create_function("AsEWKB", 1, lambda x: x)
    dbapi_connection.create_function("AsText", 1, lambda x: x)
TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=test_engine)


def override_get_db():
    db = TestingSessionLocal()
    try:
        yield db
    finally:
        db.close()


@pytest.fixture(scope="module")
def client():
    Base.metadata.create_all(bind=test_engine)
    app.dependency_overrides[get_db] = override_get_db

    db = TestingSessionLocal()
    muni = Municipality(
        id=uuid.uuid4(),
        name_en="Laligurans Municipality",
        name_ne="लालीगुराँस नगरपालिका",
        district_en="Terhathum",
        district_ne="तेह्रथुम",
        province="Koshi",
        code="KSH-THR-LAL",
    )
    db.add(muni)
    db.flush()

    pw = hash_password("Koshi@2083")
    users = [
        User(
            id=uuid.uuid4(),
            full_name_en="Operator One",
            full_name_ne="अपरेटर १",
            phone="9800000001",
            password_hash=pw,
            role=UserRole.OPERATOR,
            municipality_id=muni.id,
            ward_no=3,
            email="operator1@agrisync.koshi.gov.np",
            email_verified=False,
            is_verified=True,
        ),
        User(
            id=uuid.uuid4(),
            full_name_en="Inspector One",
            full_name_ne="निरीक्षक १",
            phone="9800000002",
            password_hash=pw,
            role=UserRole.INSPECTOR,
            municipality_id=muni.id,
            email="inspector1@agrisync.koshi.gov.np",
            email_verified=False,
            is_verified=True,
        ),
        User(
            id=uuid.uuid4(),
            full_name_en="Admin One",
            full_name_ne="प्रशासक १",
            phone="9800000003",
            password_hash=pw,
            role=UserRole.MUNICIPAL_ADMIN,
            municipality_id=muni.id,
            email="admin1@koshi.gov.np",
            email_verified=True,
            is_verified=True,
        ),
        User(
            id=uuid.uuid4(),
            full_name_en="Wholesaler One",
            full_name_ne="थोक व्यापारी १",
            phone="9800000004",
            password_hash=pw,
            role=UserRole.WHOLESALER,
            municipality_id=muni.id,
            email="trader1@koshiagro.com.np",
            email_verified=True,
            is_verified=True,
        ),
    ]
    db.add_all(users)
    db.commit()
    db.close()

    with TestClient(app) as c:
        yield c

    app.dependency_overrides.clear()
    Base.metadata.drop_all(bind=test_engine)


def _auth_headers(client: TestClient, phone: str) -> dict[str, str]:
    res = client.post(
        "/api/v1/auth/login", json={"phone": phone, "password": "Koshi@2083"}
    )
    assert res.status_code == 200
    token = res.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


def test_qr_hmac_tamper_detection():
    sig = sign_transit_pass("KSH-2083-0894", "Ko 1 Kha 4521", "245.50", "2455.00")
    assert verify_transit_pass_signature(
        "KSH-2083-0894", "Ko 1 Kha 4521", Decimal("245.50"), Decimal("2455.00"), sig
    )
    # Tampered weight must fail HMAC verification
    assert not verify_transit_pass_signature(
        "KSH-2083-0894", "Ko 1 Kha 4521", Decimal("999.00"), Decimal("2455.00"), sig
    )
    # Tampered signature must fail
    assert not verify_transit_pass_signature(
        "KSH-2083-0894", "Ko 1 Kha 4521", Decimal("245.50"), Decimal("2455.00"), "deadbeef"
    )


def test_offline_batch_sync_idempotency(client: TestClient):
    op_headers = _auth_headers(client, "9800000001")
    pass_uuid = str(uuid.uuid4())
    harvest_uuid = str(uuid.uuid4())

    payload = {
        "farmers": [
            {
                "full_name_en": "Dhan Bahadur Limbu",
                "full_name_ne": "धन बहादुर लिम्बू",
                "citizenship_no": "11-01-78-99999",
                "phone": "9842099999",
                "ward_no": 3,
                "kyc_verified": True,
                "ocr_confidence": 0.94,
            }
        ],
        "transit_passes": [
            {
                "client_uuid": pass_uuid,
                "chalani_code": "KSH-2083-9001",
                "origin_ward": 3,
                "vehicle_no": "Ko 1 Kha 8888",
                "driver_name": "Ram Rai",
                "driver_phone": "9800001111",
                "destination_hub": "Dharan Krishi Bazar",
                "total_weight_kg": 120.0,
                "municipal_tax_npr": 1200.0,
            }
        ],
        "harvest_entries": [
            {
                "client_uuid": harvest_uuid,
                "farmer_citizenship_no": "11-01-78-99999",
                "ward_no": 3,
                "crop_type": "CARDAMOM",
                "grade": "A",
                "net_weight_kg": 120.0,
                "rate_per_kg": 1980.0,
                "total_value_npr": 237600.0,
                "transit_pass_client_uuid": pass_uuid,
                "recorded_at_bs": "2083-08-28",
            }
        ],
        "checkpost_logs": [],
    }

    first = client.post("/api/v1/sync/batch", json=payload, headers=op_headers)
    assert first.status_code == 200
    assert first.json()["synced"]["farmers"] == 1
    assert first.json()["synced"]["transit_passes"] == 1
    assert first.json()["synced"]["harvest_entries"] == 1

    # Replay exact same offline batch -> 0 new inserts (100% idempotent)
    second = client.post("/api/v1/sync/batch", json=payload, headers=op_headers)
    assert second.status_code == 200
    assert second.json()["synced"]["farmers"] == 0
    assert second.json()["synced"]["transit_passes"] == 0
    assert second.json()["synced"]["harvest_entries"] == 0


def test_rbac_isolation(client: TestClient):
    op_headers = _auth_headers(client, "9800000001")
    insp_headers = _auth_headers(client, "9800000002")
    admin_headers = _auth_headers(client, "9800000003")
    whole_headers = _auth_headers(client, "9800000004")

    # Operator cannot access Municipal Admin dashboard
    assert client.get("/api/v1/governance/dashboard", headers=op_headers).status_code == 403

    # Wholesaler cannot invoke offline sync
    assert (
        client.post(
            "/api/v1/sync/batch",
            json={"farmers": [], "transit_passes": [], "harvest_entries": [], "checkpost_logs": []},
            headers=whole_headers,
        ).status_code
        == 403
    )

    # Inspector cannot generate a transit pass
    assert (
        client.post(
            "/api/v1/passes/generate",
            json={
                "client_uuid": str(uuid.uuid4()),
                "chalani_code": "KSH-2083-0000",
                "origin_ward": 1,
                "vehicle_no": "Ko 1 Kha 1111",
                "driver_name": "Test",
                "driver_phone": "9800000000",
                "destination_hub": "Dharan",
                "total_weight_kg": 10,
                "municipal_tax_npr": 50,
            },
            headers=insp_headers,
        ).status_code
        == 403
    )

    # Admin can access governance dashboard
    dash = client.get("/api/v1/governance/dashboard", headers=admin_headers)
    assert dash.status_code == 200
    assert "kpis" in dash.json()


def test_brevo_otp_security_and_forgot_password(client: TestClient):
    from app.services.email_service import _get_redis_client, _otp_key, _rate_key

    _MEM_RATE_LIMIT.clear()
    r = _get_redis_client()
    if r is not None:
        r.delete(
            _rate_key("admin1@koshi.gov.np"),
            _otp_key("admin1@koshi.gov.np", "FORGOT_PASSWORD"),
        )
    otp, _ = dispatch_email_otp("admin1@koshi.gov.np", "FORGOT_PASSWORD", "Admin One")
    assert len(otp) == 6 and otp.isdigit()

    # Rate limit blocks immediate second dispatch within 60s
    with pytest.raises(ValueError, match="Rate limit"):
        dispatch_email_otp("admin1@koshi.gov.np", "FORGOT_PASSWORD", "Admin One")

    # Wrong OTP fails and tracks 3-attempt lockout
    assert not verify_email_otp_code("admin1@koshi.gov.np", "FORGOT_PASSWORD", "000000")
    # Valid OTP resets password via endpoint
    res = client.post(
        "/api/v1/auth/reset-password",
        json={"email": "admin1@koshi.gov.np", "otp": otp, "new_password": "NewKoshi@2083"},
    )
    assert res.status_code == 200
    assert res.json()["status"] == "password_reset_success"

    # Login with new password succeeds
    login_res = client.post(
        "/api/v1/auth/login",
        json={"phone": "9800000003", "password": "NewKoshi@2083"},
    )
    assert login_res.status_code == 200


def test_single_doc_ocr_90_percent_confidence_gate():
    passed, low = evaluate_confidence_gate(
        {
            "full_name_ne": 0.94,
            "full_name_en": 0.92,
            "citizenship_no": 0.95,
            "ward_no": 0.91,
        },
        doc_type="CITIZENSHIP",
    )
    assert passed is True
    assert low == []

    passed_low, low_fields = evaluate_confidence_gate(
        {
            "full_name_ne": 0.94,
            "full_name_en": 0.85,
            "citizenship_no": 0.95,
            "ward_no": 0.91,
        },
        doc_type="CITIZENSHIP",
    )
    assert passed_low is False
    assert low_fields == ["full_name_en"]
