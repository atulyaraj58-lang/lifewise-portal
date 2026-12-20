"""Phase-ready subscription & webhook integration module.

LIFEWISE INDIA Phase 1 provides free access to all life education modules.
When paid supporter/premium tiers are enabled in Phase 2+, configure
RAZORPAY_WEBHOOK_SECRET or STRIPE_WEBHOOK_SECRET in the server environment.
"""

import hashlib
import hmac
import json
import sqlite3
from typing import Any, Dict, Tuple

from backend.config import (
    RAZORPAY_KEY_ID,
    RAZORPAY_WEBHOOK_SECRET,
    STRIPE_SECRET_KEY,
    STRIPE_WEBHOOK_SECRET,
)
from backend.db import now_iso


def get_billing_capabilities() -> Dict[str, Any]:
    return {
        "phase": "open_access",
        "razorpay_configured": bool(RAZORPAY_KEY_ID and RAZORPAY_WEBHOOK_SECRET),
        "stripe_configured": bool(STRIPE_SECRET_KEY and STRIPE_WEBHOOK_SECRET),
        "message": (
            "All 17 pillars and Life Guides are currently open access at ₹0."
            if not (RAZORPAY_WEBHOOK_SECRET or STRIPE_WEBHOOK_SECRET)
            else "Payment webhook verification is active."
        ),
    }


def verify_razorpay_signature(raw_body: bytes, signature: str) -> bool:
    if not RAZORPAY_WEBHOOK_SECRET or not signature:
        return False
    expected = hmac.new(
        RAZORPAY_WEBHOOK_SECRET.encode("utf-8"), raw_body, hashlib.sha256
    ).hexdigest()
    return hmac.compare_digest(expected, signature)


def verify_stripe_signature(raw_body: bytes, sig_header: str) -> bool:
    if not STRIPE_WEBHOOK_SECRET or not sig_header:
        return False
    parts = {}
    for item in sig_header.split(","):
        if "=" in item:
            k, v = item.strip().split("=", 1)
            parts[k] = v
    timestamp = parts.get("t", "")
    v1 = parts.get("v1", "")
    if not timestamp or not v1:
        return False
    signed_payload = f"{timestamp}.".encode("utf-8") + raw_body
    expected = hmac.new(
        STRIPE_WEBHOOK_SECRET.encode("utf-8"), signed_payload, hashlib.sha256
    ).hexdigest()
    return hmac.compare_digest(expected, v1)


def handle_webhook(
    conn: sqlite3.Connection, provider: str, raw_body: bytes, headers: Dict[str, str]
) -> Tuple[int, Dict[str, Any]]:
    if provider == "razorpay":
        if not RAZORPAY_WEBHOOK_SECRET:
            return 503, {"error": "RAZORPAY_WEBHOOK_SECRET is not configured on the server."}
        sig = headers.get("x-razorpay-signature", "")
        if not verify_razorpay_signature(raw_body, sig):
            return 401, {"error": "Invalid Razorpay webhook signature."}
    elif provider == "stripe":
        if not STRIPE_WEBHOOK_SECRET:
            return 503, {"error": "STRIPE_WEBHOOK_SECRET is not configured on the server."}
        sig = headers.get("stripe-signature", "")
        if not verify_stripe_signature(raw_body, sig):
            return 401, {"error": "Invalid Stripe webhook signature."}
    else:
        return 400, {"error": "Unsupported billing provider."}

    try:
        payload = json.loads(raw_body.decode("utf-8"))
    except Exception:
        return 400, {"error": "Invalid JSON payload."}

    event_id = str(payload.get("id") or payload.get("event_id") or "")
    event_type = str(payload.get("event") or payload.get("type") or "unknown")
    if not event_id:
        event_id = hashlib.sha256(raw_body).hexdigest()[:32]

    existing = conn.execute(
        "SELECT id FROM webhook_events WHERE event_id = ?", (event_id,)
    ).fetchone()
    if existing:
        return 200, {"status": "already_processed", "event_id": event_id}

    conn.execute(
        """
        INSERT INTO webhook_events (provider, event_id, event_type, payload_json, processed, received_at)
        VALUES (?, ?, ?, ?, 1, ?)
        """,
        (provider, event_id, event_type, raw_body.decode("utf-8", errors="replace"), now_iso()),
    )
    return 200, {"status": "recorded", "event_id": event_id, "event_type": event_type}
