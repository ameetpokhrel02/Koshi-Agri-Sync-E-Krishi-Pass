from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.rbac import get_current_user
from app.core.security import (
    create_access_token,
    create_refresh_token,
    hash_password,
    verify_password,
)
from app.db.session import get_db
from app.models import Municipality, User, UserRole
from app.schemas import (
    ForgotPasswordRequest,
    LoginRequest,
    ResetPasswordRequest,
    SendEmailOtpRequest,
    TokenResponse,
    UserProfile,
    VerifyEmailOtpRequest,
    VerifyOtpRequest,
)
from app.services.email_service import (
    dispatch_email_otp,
    verify_email_otp_code,
)

router = APIRouter(prefix="/auth", tags=["Authentication"])

MANDATORY_EMAIL_ROLES = {
    UserRole.MUNICIPAL_ADMIN,
    UserRole.WHOLESALER,
    UserRole.SUPER_ADMIN,
}


def _build_user_profile(user: User, db: Session) -> UserProfile:
    muni = db.query(Municipality).filter(Municipality.id == user.municipality_id).first()
    return UserProfile(
        id=user.id,
        full_name_en=user.full_name_en,
        full_name_ne=user.full_name_ne,
        phone=user.phone,
        email=user.email,
        email_verified=user.email_verified,
        profile_completed=user.profile_completed,
        kyc_verified=user.kyc_verified,
        role=user.role,
        municipality_id=user.municipality_id,
        municipality_name_en=muni.name_en if muni else None,
        municipality_name_ne=muni.name_ne if muni else None,
        ward_no=user.ward_no,
        hub_or_gate_name=user.hub_or_gate_name,
        pan_vat_no=user.pan_vat_no,
    )


@router.post("/login", response_model=TokenResponse)
def login(payload: LoginRequest, db: Session = Depends(get_db)) -> TokenResponse:
    user = None
    if payload.email:
        identifier = payload.email.strip().lower()
        user = db.query(User).filter(User.email == identifier).first()
        if not user:
            user = db.query(User).filter(User.phone == payload.email.strip()).first()
    elif payload.phone:
        user = db.query(User).filter(User.phone == payload.phone.strip()).first()

    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password",
        )
    if not user.is_verified:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Account awaiting municipal verification",
        )
    if user.role in MANDATORY_EMAIL_ROLES and not user.email_verified:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Email OTP verification required for this role before login",
        )

    access = create_access_token(
        subject=str(user.id),
        role=user.role.value,
        municipality_id=str(user.municipality_id),
    )
    refresh = create_refresh_token(subject=str(user.id))
    return TokenResponse(
        access_token=access,
        refresh_token=refresh,
        user=_build_user_profile(user, db),
    )


@router.post("/send-email-otp")
def send_email_otp(payload: SendEmailOtpRequest, db: Session = Depends(get_db)):
    """Dispatch a 6-digit Brevo Email OTP with 1/60s rate limit and 10m TTL."""
    user = db.query(User).filter(User.email == payload.email.strip().lower()).first()
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="No account registered with this email",
        )
    try:
        _, delivered = dispatch_email_otp(
            email=payload.email,
            purpose=payload.purpose,  # type: ignore[arg-type]
            recipient_name=user.full_name_en,
        )
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail=str(exc),
        )
    return {
        "status": "otp_dispatched",
        "email": payload.email,
        "purpose": payload.purpose,
        "ttl_seconds": 600,
        "brevo_delivered": delivered,
    }


@router.post("/verify-email-otp")
def verify_email_otp(payload: VerifyEmailOtpRequest, db: Session = Depends(get_db)):
    """Verify 6-digit Brevo Email OTP (max 3 attempts) and mark email_verified=True."""
    user = db.query(User).filter(User.email == payload.email.strip().lower()).first()
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="No account registered with this email",
        )
    try:
        valid = verify_email_otp_code(
            email=payload.email,
            purpose=payload.purpose,  # type: ignore[arg-type]
            otp=payload.otp,
        )
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_429_TOO_MANY_REQUESTS, detail=str(exc))

    if not valid:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired OTP code",
        )

    if payload.purpose in ("VERIFY_EMAIL", "LOGIN_2FA"):
        user.email_verified = True
        db.commit()
        db.refresh(user)

    if payload.purpose == "LOGIN_2FA":
        access = create_access_token(
            subject=str(user.id),
            role=user.role.value,
            municipality_id=str(user.municipality_id),
        )
        refresh = create_refresh_token(subject=str(user.id))
        return {
            "verified": True,
            "access_token": access,
            "refresh_token": refresh,
            "user": _build_user_profile(user, db),
        }

    return {"verified": True, "email": user.email, "email_verified": user.email_verified}


@router.post("/forgot-password")
def forgot_password(payload: ForgotPasswordRequest, db: Session = Depends(get_db)):
    """Send Forgot Password 6-digit OTP via Brevo SMTP/API."""
    user = db.query(User).filter(User.email == payload.email.strip().lower()).first()
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="No account registered with this email",
        )
    try:
        _, delivered = dispatch_email_otp(
            email=payload.email,
            purpose="FORGOT_PASSWORD",
            recipient_name=user.full_name_en,
        )
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_429_TOO_MANY_REQUESTS, detail=str(exc))

    return {
        "status": "reset_otp_sent",
        "email": payload.email,
        "ttl_seconds": 600,
        "brevo_delivered": delivered,
    }


@router.post("/reset-password")
def reset_password(payload: ResetPasswordRequest, db: Session = Depends(get_db)):
    """Verify Forgot Password OTP and update user password hash."""
    user = db.query(User).filter(User.email == payload.email.strip().lower()).first()
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="No account registered with this email",
        )
    try:
        valid = verify_email_otp_code(
            email=payload.email,
            purpose="FORGOT_PASSWORD",
            otp=payload.otp,
        )
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_429_TOO_MANY_REQUESTS, detail=str(exc))

    if not valid:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired password reset OTP",
        )

    user.password_hash = hash_password(payload.new_password)
    user.email_verified = True
    db.commit()
    return {"status": "password_reset_success"}


@router.post("/verify-otp", response_model=TokenResponse)
def verify_otp(payload: VerifyOtpRequest, db: Session = Depends(get_db)) -> TokenResponse:
    """Verify sovereign OTP (MVP accepts demo OTP 208383 for registered accounts)."""
    user = db.query(User).filter(User.phone == payload.phone).first()
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Registered phone not found",
        )
    if payload.otp != "208383":
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid OTP code",
        )
    access = create_access_token(
        subject=str(user.id),
        role=user.role.value,
        municipality_id=str(user.municipality_id),
    )
    refresh = create_refresh_token(subject=str(user.id))
    return TokenResponse(
        access_token=access,
        refresh_token=refresh,
        user=_build_user_profile(user, db),
    )


@router.get("/me", response_model=UserProfile)
def get_me(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> UserProfile:
    return _build_user_profile(current_user, db)
