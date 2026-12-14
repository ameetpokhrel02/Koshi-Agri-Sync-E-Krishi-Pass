import hashlib
import hmac
from decimal import Decimal
from typing import Union

from app.core.config import get_settings


def _normalize_decimal(val: Union[str, int, float, Decimal]) -> str:
    """Format numeric values to 2 decimal places for canonical HMAC payloads."""
    return f"{Decimal(str(val)):.2f}"


def build_qr_payload(
    chalani_code: str,
    vehicle_no: str,
    total_weight_kg: Union[str, int, float, Decimal],
    municipal_tax_npr: Union[str, int, float, Decimal],
) -> str:
    """Build canonical E-Krishi Pass payload string."""
    wt = _normalize_decimal(total_weight_kg)
    tax = _normalize_decimal(municipal_tax_npr)
    return f"{chalani_code.strip()}|{vehicle_no.strip()}|{wt}|{tax}"


def sign_transit_pass(
    chalani_code: str,
    vehicle_no: str,
    total_weight_kg: Union[str, int, float, Decimal],
    municipal_tax_npr: Union[str, int, float, Decimal],
    secret_key: str | None = None,
) -> str:
    """Compute HMAC-SHA256 hex signature for an E-Krishi Pass."""
    key = (secret_key or get_settings().HMAC_SECRET_KEY).encode("utf-8")
    payload = build_qr_payload(
        chalani_code, vehicle_no, total_weight_kg, municipal_tax_npr
    ).encode("utf-8")
    return hmac.new(key, payload, hashlib.sha256).hexdigest()


def verify_transit_pass_signature(
    chalani_code: str,
    vehicle_no: str,
    total_weight_kg: Union[str, int, float, Decimal],
    municipal_tax_npr: Union[str, int, float, Decimal],
    provided_signature: str,
    secret_key: str | None = None,
) -> bool:
    """Constant-time verification of an E-Krishi Pass HMAC-SHA256 signature."""
    expected = sign_transit_pass(
        chalani_code, vehicle_no, total_weight_kg, municipal_tax_npr, secret_key
    )
    return hmac.compare_digest(expected, (provided_signature or "").strip())
