"""Payment Gateway Integration & Test-Mode Subscription Engine (Razorpay + Stripe)."""

import base64
import hashlib
import hmac
import json
import os
import secrets
import sqlite3
import urllib.parse
import urllib.request
from typing import Any, Dict, Tuple

from portal_backend.db import PLANS, activate_membership, now_iso


def get_payment_gateway_status() -> Dict[str, Any]:
    rzp_id = os.environ.get("RAZORPAY_KEY_ID", "").strip()
    rzp_sec = os.environ.get("RAZORPAY_KEY_SECRET", "").strip()
    rzp_wh = os.environ.get("RAZORPAY_WEBHOOK_SECRET", "").strip()
    stripe_sec = os.environ.get("STRIPE_SECRET_KEY", "").strip()
    stripe_wh = os.environ.get("STRIPE_WEBHOOK_SECRET", "").strip()

    rzp_ready = bool(rzp_id and rzp_sec)
    stripe_ready = bool(stripe_sec)
    mode = "live" if (rzp_ready or stripe_ready) else "test_sandbox"
    return {
        "mode": mode,
        "razorpay_ready": rzp_ready,
        "razorpay_webhook_ready": bool(rzp_wh),
        "stripe_ready": stripe_ready,
        "stripe_webhook_ready": bool(stripe_wh),
        "note": (
            "Sandbox Test Mode active (₹0 charged). Configure RAZORPAY_KEY_ID/SECRET or STRIPE_SECRET_KEY in .env to accept real bank payouts."
            if mode == "test_sandbox"
            else "Live payment gateway credentials detected on server."
        ),
    }


def create_checkout_order(
    conn: sqlite3.Connection,
    user: sqlite3.Row,
    plan_code: str,
    preferred_provider: str = "razorpay",
    base_url: str = "http://127.0.0.1:8000",
) -> Tuple[int, Dict[str, Any]]:
    if plan_code not in ("pro_monthly", "pro_annual"):
        return 400, {"error": "Invalid subscription plan selected."}

    plan = PLANS[plan_code]
    amount_inr = plan["price_inr"]
    order_ref = f"LW_{secrets.token_hex(6).upper()}"
    now = now_iso()

    rzp_id = os.environ.get("RAZORPAY_KEY_ID", "").strip()
    rzp_sec = os.environ.get("RAZORPAY_KEY_SECRET", "").strip()
    stripe_sec = os.environ.get("STRIPE_SECRET_KEY", "").strip()

    # 1. Live Razorpay Payment Link (if configured)
    if preferred_provider == "razorpay" and rzp_id and rzp_sec:
        auth_b64 = base64.b64encode(f"{rzp_id}:{rzp_sec}".encode("utf-8")).decode("ascii")
        payload = {
            "amount": amount_inr * 100,
            "currency": "INR",
            "description": f"{plan['name']} — LIFEWISE Portal",
            "customer": {"name": user["full_name"], "email": user["email"]},
            "reference_id": order_ref,
            "callback_url": f"{base_url.rstrip('/')}/#/account",
            "callback_method": "get",
            "notes": {"user_id": str(user["id"]), "plan_code": plan_code, "order_ref": order_ref},
        }
        req = urllib.request.Request(
            "https://api.razorpay.com/v1/payment_links",
            data=json.dumps(payload).encode("utf-8"),
            headers={"Authorization": f"Basic {auth_b64}", "Content-Type": "application/json"},
            method="POST",
        )
        with urllib.request.urlopen(req, timeout=15) as resp:
            rzp_data = json.loads(resp.read().decode("utf-8"))
        conn.execute(
            """
            INSERT INTO subscription_orders (order_ref, user_id, plan_code, amount_inr, provider, provider_order_id, checkout_url, status, created_at)
            VALUES (?, ?, ?, ?, 'razorpay', ?, ?, 'pending', ?)
            """,
            (order_ref, user["id"], plan_code, amount_inr, rzp_data.get("id", ""), rzp_data.get("short_url", ""), now),
        )
        return 201, {
            "mode": "live",
            "provider": "razorpay",
            "order_ref": order_ref,
            "checkout_url": rzp_data.get("short_url", ""),
            "amount_inr": amount_inr,
            "plan": plan,
        }

    # 2. Live Stripe Checkout Session (if configured)
    if preferred_provider == "stripe" and stripe_sec:
        form = urllib.parse.urlencode(
            {
                "mode": "subscription",
                "success_url": f"{base_url.rstrip('/')}/#/account?checkout=success",
                "cancel_url": f"{base_url.rstrip('/')}/#/pricing?checkout=cancelled",
                "customer_email": user["email"],
                "client_reference_id": f"{user['id']}:{plan_code}:{order_ref}",
                "line_items[0][price_data][currency]": "inr",
                "line_items[0][price_data][unit_amount]": str(amount_inr * 100),
                "line_items[0][price_data][recurring][interval]": plan["interval"],
                "line_items[0][price_data][product_data][name]": plan["name"],
                "line_items[0][quantity]": "1",
            }
        ).encode("utf-8")
        req = urllib.request.Request(
            "https://api.stripe.com/v1/checkout/sessions",
            data=form,
            headers={
                "Authorization": f"Bearer {stripe_sec}",
                "Content-Type": "application/x-www-form-urlencoded",
            },
            method="POST",
        )
        with urllib.request.urlopen(req, timeout=15) as resp:
            st_data = json.loads(resp.read().decode("utf-8"))
        conn.execute(
            """
            INSERT INTO subscription_orders (order_ref, user_id, plan_code, amount_inr, provider, provider_order_id, checkout_url, status, created_at)
            VALUES (?, ?, ?, ?, 'stripe', ?, ?, 'pending', ?)
            """,
            (order_ref, user["id"], plan_code, amount_inr, st_data.get("id", ""), st_data.get("url", ""), now),
        )
        return 201, {
            "mode": "live",
            "provider": "stripe",
            "order_ref": order_ref,
            "checkout_url": st_data.get("url", ""),
            "amount_inr": amount_inr,
            "plan": plan,
        }

    # 3. Sandbox Test Mode (Zero Real Money — tests the exact order -> webhook -> entitlement pipeline)
    conn.execute(
        """
        INSERT INTO subscription_orders (order_ref, user_id, plan_code, amount_inr, provider, provider_order_id, status, created_at)
        VALUES (?, ?, ?, ?, 'test_sandbox', ?, 'pending', ?)
        """,
        (order_ref, user["id"], plan_code, amount_inr, f"TEST_{order_ref}", now),
    )
    return 201, {
        "mode": "test_sandbox",
        "provider": "test_sandbox",
        "order_ref": order_ref,
        "amount_inr": amount_inr,
        "plan": plan,
    }


def complete_test_order(conn: sqlite3.Connection, user_id: int, order_ref: str) -> Tuple[int, Dict[str, Any]]:
    gw = get_payment_gateway_status()
    if gw["mode"] != "test_sandbox":
        return 403, {"error": "Test simulation is disabled while live payment keys are active."}

    order = conn.execute(
        "SELECT * FROM subscription_orders WHERE order_ref = ? AND user_id = ?",
        (order_ref, user_id),
    ).fetchone()
    if not order:
        return 404, {"error": "Order reference not found."}
    if order["status"] == "paid":
        return 200, {"status": "already_paid"}

    now = now_iso()
    conn.execute(
        "UPDATE subscription_orders SET status = 'paid', paid_at = ? WHERE id = ?",
        (now, order["id"]),
    )
    event_id = f"evt_test_{order_ref}"
    conn.execute(
        """
        INSERT OR IGNORE INTO webhook_events (provider, event_id, event_type, payload_json, processed, received_at)
        VALUES ('test_sandbox', ?, 'subscription.charged', ?, 1, ?)
        """,
        (
            event_id,
            json.dumps({"order_ref": order_ref, "user_id": user_id, "plan_code": order["plan_code"], "amount_inr": order["amount_inr"]}),
            now,
        ),
    )
    membership = activate_membership(conn, user_id, order["plan_code"], "test_sandbox", order["provider_order_id"])
    return 200, {"status": "paid", "membership": membership, "event_id": event_id}


def process_live_webhook(
    conn: sqlite3.Connection, provider: str, raw_body: bytes, headers: Dict[str, str]
) -> Tuple[int, Dict[str, Any]]:
    if provider == "razorpay":
        secret = os.environ.get("RAZORPAY_WEBHOOK_SECRET", "").strip()
        if not secret:
            return 503, {"error": "RAZORPAY_WEBHOOK_SECRET is not configured."}
        sig = headers.get("x-razorpay-signature", "")
        expected = hmac.new(secret.encode("utf-8"), raw_body, hashlib.sha256).hexdigest()
        if not sig or not hmac.compare_digest(expected, sig):
            return 401, {"error": "Invalid Razorpay webhook signature."}
    elif provider == "stripe":
        secret = os.environ.get("STRIPE_WEBHOOK_SECRET", "").strip()
        if not secret:
            return 503, {"error": "STRIPE_WEBHOOK_SECRET is not configured."}
        sig_header = headers.get("stripe-signature", "")
        parts = dict(p.strip().split("=", 1) for p in sig_header.split(",") if "=" in p)
        ts = parts.get("t", "")
        v1 = parts.get("v1", "")
        expected = hmac.new(secret.encode("utf-8"), f"{ts}.".encode("utf-8") + raw_body, hashlib.sha256).hexdigest()
        if not ts or not v1 or not hmac.compare_digest(expected, v1):
            return 401, {"error": "Invalid Stripe webhook signature."}
    else:
        return 400, {"error": "Unsupported webhook provider."}

    payload = json.loads(raw_body.decode("utf-8"))
    event_id = str(payload.get("id") or hashlib.sha256(raw_body).hexdigest()[:32])
    event_type = str(payload.get("event") or payload.get("type") or "unknown")

    if conn.execute("SELECT id FROM webhook_events WHERE event_id = ?", (event_id,)).fetchone():
        return 200, {"status": "already_processed", "event_id": event_id}

    now = now_iso()
    conn.execute(
        "INSERT INTO webhook_events (provider, event_id, event_type, payload_json, processed, received_at) VALUES (?, ?, ?, ?, 1, ?)",
        (provider, event_id, event_type, raw_body.decode("utf-8", errors="replace"), now),
    )

    # Fulfill order if payment/subscription event matches an order_ref
    if event_type in ("payment_link.paid", "subscription.charged", "checkout.session.completed"):
        order_ref = ""
        if provider == "razorpay":
            pl = payload.get("payload", {}).get("payment_link", {}).get("entity", {})
            order_ref = pl.get("reference_id") or pl.get("notes", {}).get("order_ref", "")
        elif provider == "stripe":
            cref = payload.get("data", {}).get("object", {}).get("client_reference_id", "")
            if ":" in cref:
                order_ref = cref.rsplit(":", 1)[-1]
        if order_ref:
            order = conn.execute("SELECT * FROM subscription_orders WHERE order_ref = ?", (order_ref,)).fetchone()
            if order and order["status"] != "paid":
                conn.execute("UPDATE subscription_orders SET status = 'paid', paid_at = ? WHERE id = ?", (now, order["id"]))
                activate_membership(conn, order["user_id"], order["plan_code"], provider, order["provider_order_id"])

    return 200, {"status": "processed", "event_id": event_id, "event_type": event_type}
