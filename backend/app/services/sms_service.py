import json
import logging
from datetime import datetime, timezone
from typing import Any, Dict

import redis

from app.core.config import get_settings

logger = logging.getLogger("koshi.sms")


def build_nepali_harvest_sms(
    farmer_name_ne: str,
    crop_type: str,
    net_weight_kg: str,
    total_value_npr: str,
    chalani_code: str,
    recorded_at_bs: str,
) -> str:
    """Format a Nepali Unicode SMS receipt for the beneficiary farmer."""
    return (
        f"कोशी कृषि-सिङ्क रसिद ({recorded_at_bs}): "
        f"{farmer_name_ne} ज्यू, तपाइँको {crop_type} ({net_weight_kg} केजी) "
        f"रु. {total_value_npr} मा दर्ता भयो। चलानी नं: {chalani_code}।"
    )


def queue_nepali_sms(phone: str, message_ne: str, metadata: Dict[str, Any] | None = None) -> bool:
    """Push Nepali Unicode SMS payload to local Redis queue (best-effort)."""
    payload = {
        "phone": phone,
        "message": message_ne,
        "metadata": metadata or {},
        "queued_at": datetime.now(timezone.utc).isoformat(),
    }
    try:
        client = redis.Redis.from_url(get_settings().REDIS_URL, socket_connect_timeout=1)
        client.rpush("koshi:sms_queue", json.dumps(payload, ensure_ascii=False))
        return True
    except Exception as exc:
        logger.info("SMS queued locally (Redis unavailable: %s): %s", exc, payload)
        return False
