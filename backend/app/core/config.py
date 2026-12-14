from functools import lru_cache
from typing import List
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Application settings loaded from environment variables."""

    APP_NAME: str = "Koshi Agri-Sync & E-Krishi Pass"
    API_V1_PREFIX: str = "/api/v1"

    DATABASE_URL: str = (
        "postgresql+psycopg2://koshi:koshi_sovereign_2083@localhost:5432/koshi_agrisync"
    )
    REDIS_URL: str = "redis://localhost:6379/0"

    JWT_SECRET_KEY: str = "koshi-sovereign-jwt-secret-change-in-prod-2083"
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 720
    REFRESH_TOKEN_EXPIRE_DAYS: int = 14
    HMAC_SECRET_KEY: str = "koshi-ekrishi-hmac-sovereign-key-2083"

    CORS_ORIGINS: str = "http://localhost:3000,http://127.0.0.1:3000"
    OCR_OFFLINE_ONLY: bool = True

    # Brevo SMTP & Transactional Email Configuration
    BREVO_SMTP_HOST: str = "smtp-relay.brevo.com"
    BREVO_SMTP_PORT: int = 587
    BREVO_SMTP_LOGIN: str = ""
    BREVO_SMTP_KEY: str = ""
    BREVO_SENDER_EMAIL: str = "noreply@agrisync.koshi.gov.np"
    BREVO_SENDER_NAME: str = "Koshi Agri-Sync Governance Portal"
    OTP_EXPIRE_SECONDS: int = 600

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    @property
    def cors_origin_list(self) -> List[str]:
        return [o.strip() for o in self.CORS_ORIGINS.split(",") if o.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()
