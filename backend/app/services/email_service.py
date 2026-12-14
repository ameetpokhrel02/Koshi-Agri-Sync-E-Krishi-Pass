import hashlib
import logging
import secrets
import smtplib
import time
from email.message import EmailMessage
from typing import Dict, Literal, Optional, Tuple

import httpx
import redis

from app.core.config import get_settings

logger = logging.getLogger("koshi.brevo_email")

OtpPurpose = Literal["VERIFY_EMAIL", "FORGOT_PASSWORD", "LOGIN_2FA"]

# In-memory fallback store used when Redis is unavailable (e.g. unit tests)
_MEM_OTP_STORE: Dict[str, Tuple[str, str, int, float]] = {}
_MEM_RATE_LIMIT: Dict[str, float] = {}


def _get_redis_client() -> Optional[redis.Redis]:
    try:
        client = redis.Redis.from_url(
            get_settings().REDIS_URL, socket_connect_timeout=1, decode_responses=True
        )
        client.ping()
        return client
    except Exception:
        return None


def generate_6digit_otp() -> str:
    """Generate a cryptographically secure 6-digit numeric OTP."""
    return f"{secrets.randbelow(1_000_000):06d}"


def hash_otp(otp: str, salt: str) -> str:
    """Compute salted SHA-256 hash of a 6-digit OTP."""
    return hashlib.sha256(f"{salt}:{otp}".encode("utf-8")).hexdigest()


def _otp_key(email: str, purpose: OtpPurpose) -> str:
    return f"koshi:email_otp:{purpose}:{email.strip().lower()}"


def _rate_key(email: str) -> str:
    return f"koshi:email_otp_rate:{email.strip().lower()}"


def store_email_otp(email: str, purpose: OtpPurpose, otp: str) -> None:
    """Store salted SHA-256 OTP hash in Redis with 600s TTL and 60s rate limit."""
    settings = get_settings()
    ttl = settings.OTP_EXPIRE_SECONDS
    salt = secrets.token_hex(16)
    otp_hash = hash_otp(otp, salt)
    norm_email = email.strip().lower()
    r = _get_redis_client()

    if r is not None:
        r_key = _rate_key(norm_email)
        if r.exists(r_key):
            raise ValueError("Rate limit: Please wait 60 seconds before requesting another OTP.")
        o_key = _otp_key(norm_email, purpose)
        r.hset(o_key, mapping={"salt": salt, "hash": otp_hash, "attempts": "0"})
        r.expire(o_key, ttl)
        r.setex(r_key, 60, "1")
        return

    now = time.time()
    last_sent = _MEM_RATE_LIMIT.get(norm_email, 0.0)
    if now - last_sent < 60.0:
        raise ValueError("Rate limit: Please wait 60 seconds before requesting another OTP.")
    _MEM_RATE_LIMIT[norm_email] = now
    _MEM_OTP_STORE[_otp_key(norm_email, purpose)] = (salt, otp_hash, 0, now + ttl)


def verify_email_otp_code(email: str, purpose: OtpPurpose, otp: str) -> bool:
    """Verify 6-digit OTP against salted SHA-256 hash with max 3 attempts."""
    norm_email = email.strip().lower()
    o_key = _otp_key(norm_email, purpose)
    r = _get_redis_client()

    if r is not None:
        data = r.hgetall(o_key)
        if not data:
            return False
        attempts = int(data.get("attempts", "0"))
        if attempts >= 3:
            r.delete(o_key)
            raise ValueError("Maximum 3 verification attempts exceeded. Request a new OTP.")
        expected = data.get("hash", "")
        salt = data.get("salt", "")
        if secrets.compare_digest(hash_otp(otp.strip(), salt), expected):
            r.delete(o_key)
            return True
        r.hincrby(o_key, "attempts", 1)
        return False

    entry = _MEM_OTP_STORE.get(o_key)
    if not entry:
        return False
    salt, expected, attempts, expires_at = entry
    if time.time() > expires_at:
        _MEM_OTP_STORE.pop(o_key, None)
        return False
    if attempts >= 3:
        _MEM_OTP_STORE.pop(o_key, None)
        raise ValueError("Maximum 3 verification attempts exceeded. Request a new OTP.")
    if secrets.compare_digest(hash_otp(otp.strip(), salt), expected):
        _MEM_OTP_STORE.pop(o_key, None)
        return True
    _MEM_OTP_STORE[o_key] = (salt, expected, attempts + 1, expires_at)
    return False


def build_bilingual_otp_email(purpose: OtpPurpose, otp: str, recipient_name: str = "") -> Tuple[str, str]:
    """Build bilingual EN + Nepali email subject and HTML body."""
    if purpose == "FORGOT_PASSWORD":
        subject = "[Koshi Agri-Sync] Password Reset Code — Valid for 10 mins"
        title_en = "Password Reset Verification Code"
        title_ne = "पासवर्ड रिसेट प्रमाणीकरण कोड"
    elif purpose == "LOGIN_2FA":
        subject = f"[Koshi Agri-Sync] Official 2FA Login OTP: {otp}"
        title_en = "Two-Factor Authentication Code"
        title_ne = "दुई-चरण प्रमाणीकरण कोड"
    else:
        subject = f"[Koshi Agri-Sync] Verify your official account — OTP: {otp}"
        title_en = "Official Account Email Verification"
        title_ne = "आधिकारिक खाता इमेल प्रमाणीकरण"

    greeting = f"Namaste {recipient_name}," if recipient_name else "Namaste,"
    html_body = f"""
    <div style="font-family: Arial, sans-serif; max-width: 560px; margin: 0 auto; border: 1px solid #E2E8F0; border-radius: 10px; overflow: hidden;">
      <div style="background: #14532D; color: #FFFFFF; padding: 16px 20px; border-bottom: 4px solid #B91C1C;">
        <div style="font-size: 12px; opacity: 0.9;">नेपाल सरकार | कोशी प्रदेश — Government of Nepal | Koshi Province</div>
        <div style="font-size: 18px; font-weight: bold; margin-top: 4px;">Koshi Agri-Sync Governance Portal</div>
      </div>
      <div style="padding: 24px; background: #FFFFFF; color: #0F172A;">
        <p style="margin: 0 0 12px;">{greeting}</p>
        <h2 style="margin: 0 0 6px; font-size: 16px; color: #14532D;">{title_en}</h2>
        <div style="font-size: 14px; color: #475569; margin-bottom: 16px;">{title_ne}</div>
        <div style="background: #F8FAFC; border: 1px dashed #14532D; border-radius: 8px; padding: 16px; text-align: center; margin: 16px 0;">
          <div style="font-family: monospace; font-size: 32px; font-weight: bold; letter-spacing: 6px; color: #14532D;">{otp}</div>
        </div>
        <p style="font-size: 13px; color: #475569;">
          This code expires in <strong>10 minutes</strong> (६०० सेकेन्ड). Maximum 3 attempts allowed.<br/>
          यो कोड १० मिनेटमा निष्क्रिय हुनेछ। कृपया कसैसँग साझा नगर्नुहोस्।
        </p>
      </div>
    </div>
    """
    return subject, html_body


def send_brevo_email(to_email: str, subject: str, html_body: str) -> bool:
    """Send transactional email via Brevo SMTP STARTTLS or Brevo API fallback."""
    settings = get_settings()
    if not settings.BREVO_SMTP_KEY:
        logger.info("Brevo key not configured; email to %s logged locally: %s", to_email, subject)
        return False

    # 1. Prefer Brevo SMTP Relay (port 587 STARTTLS) when BREVO_SMTP_LOGIN is configured
    if settings.BREVO_SMTP_LOGIN:
        try:
            msg = EmailMessage()
            msg["Subject"] = subject
            msg["From"] = f"{settings.BREVO_SENDER_NAME} <{settings.BREVO_SENDER_EMAIL}>"
            msg["To"] = to_email
            msg.set_content("Please view this message in an HTML-capable email client.")
            msg.add_alternative(html_body, subtype="html")

            with smtplib.SMTP(settings.BREVO_SMTP_HOST, settings.BREVO_SMTP_PORT, timeout=10) as server:
                server.starttls()
                server.login(settings.BREVO_SMTP_LOGIN, settings.BREVO_SMTP_KEY)
                server.send_message(msg)
            return True
        except Exception as exc:
            logger.warning("Brevo SMTP relay failed (%s), trying Brevo HTTP API...", exc)

    # 2. Brevo Transactional Email API v3 using xkeysib-* key
    try:
        resp = httpx.post(
            "https://api.brevo.com/v3/smtp/email",
            headers={
                "api-key": settings.BREVO_SMTP_KEY,
                "Content-Type": "application/json",
            },
            json={
                "sender": {
                    "name": settings.BREVO_SENDER_NAME,
                    "email": settings.BREVO_SENDER_EMAIL,
                },
                "to": [{"email": to_email}],
                "subject": subject,
                "htmlContent": html_body,
            },
            timeout=10.0,
        )
        return resp.status_code in (200, 201, 202)
    except Exception as exc:
        logger.warning("Brevo API dispatch failed: %s", exc)
        return False


def dispatch_email_otp(
    email: str, purpose: OtpPurpose, recipient_name: str = ""
) -> Tuple[str, bool]:
    """Generate, store hashed OTP in Redis, and send via Brevo."""
    otp = generate_6digit_otp()
    store_email_otp(email, purpose, otp)
    subject, html_body = build_bilingual_otp_email(purpose, otp, recipient_name)
    sent = send_brevo_email(email, subject, html_body)
    return otp, sent


def send_governance_onboarding_alert(
    admin_email: str, actor_name: str, actor_role: str, municipality_name: str
) -> bool:
    """Template 3: Notify Municipal Admin when an Operator or Wholesaler completes KYC onboarding."""
    subject = f"[Koshi Agri-Sync] New {actor_role} Automated KYC Onboarding — {actor_name}"
    html_body = f"""
    <div style="font-family: Arial, sans-serif; max-width: 560px; margin: 0 auto; border: 1px solid #E2E8F0; border-radius: 10px; overflow: hidden;">
      <div style="background: #1E3A8A; color: #FFFFFF; padding: 14px 20px;">
        <strong>Koshi Agri-Sync Governance Alert</strong>
      </div>
      <div style="padding: 20px; background: #FFFFFF; color: #0F172A;">
        <p>A new <strong>{actor_role}</strong> has completed Single-Document OCR KYC onboarding:</p>
        <ul>
          <li><strong>Name:</strong> {actor_name}</li>
          <li><strong>Municipality:</strong> {municipality_name}</li>
        </ul>
        <p style="font-size: 13px; color: #475569;">Please review in the Municipal Executive Governance Portal.</p>
      </div>
    </div>
    """
    return send_brevo_email(admin_email, subject, html_body)
