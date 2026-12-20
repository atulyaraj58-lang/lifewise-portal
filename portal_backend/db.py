"""Portal SQLite extensions for subscriptions, orders, and configurable installer links."""

import json
import sqlite3
from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List, Optional

IST = timezone(timedelta(hours=5, minutes=30))

PLANS = {
    "free": {
        "code": "free",
        "name": "Free Open Access",
        "price_inr": 0,
        "interval": "forever",
        "features": [
            "Core 17-Pillar LIFEWISE INDIA Curriculum",
            "All 12 'What Should I Do?' Situation Guides",
            "Playable 3D Open-World Game (Naya Nagar)",
            "Local Device Save & Browser/PWA Install",
        ],
    },
    "pro_monthly": {
        "code": "pro_monthly",
        "name": "LIFEWISE Pro Monthly",
        "price_inr": 199,
        "interval": "month",
        "features": [
            "Everything in Free Open Access",
            "Priority AI LIFE MENTOR + Full History Sync",
            "Cloud Game Saves Across Devices (SQLite Sync)",
            "Pro Supporter Badge inside App & 3D Game",
        ],
    },
    "pro_annual": {
        "code": "pro_annual",
        "name": "LIFEWISE Pro Annual",
        "price_inr": 1499,
        "interval": "year",
        "features": [
            "Everything in LIFEWISE Pro Monthly (Save 37%)",
            "12 Months Uninterrupted Cross-Device Access",
            "Early Access to New Indian Pillars & City Districts",
        ],
    },
}

PORTAL_SCHEMA_SQL = """
CREATE TABLE IF NOT EXISTS subscription_orders (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    order_ref TEXT NOT NULL UNIQUE,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    plan_code TEXT NOT NULL,
    amount_inr INTEGER NOT NULL,
    provider TEXT NOT NULL,
    provider_order_id TEXT DEFAULT '',
    checkout_url TEXT DEFAULT '',
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'paid', 'failed', 'cancelled')),
    created_at TEXT NOT NULL,
    paid_at TEXT
);

CREATE TABLE IF NOT EXISTS portal_settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL,
    updated_at TEXT NOT NULL
);
"""


def now_iso() -> str:
    return datetime.now(IST).isoformat(timespec="seconds")


def init_portal_tables(conn: sqlite3.Connection) -> None:
    conn.executescript(PORTAL_SCHEMA_SQL)
    now = now_iso()
    defaults = {
        "android_apk_url": "",
        "desktop_zip_url": "",
        "site_base_url": "http://127.0.0.1:8000",
        "brand_support_email": "support@lifewiseindia.in",
    }
    for k, v in defaults.items():
        conn.execute(
            "INSERT OR IGNORE INTO portal_settings (key, value, updated_at) VALUES (?, ?, ?)",
            (k, v, now),
        )


def get_user_membership(conn: sqlite3.Connection, user_id: int) -> Dict[str, Any]:
    row = conn.execute("SELECT * FROM memberships WHERE user_id = ?", (user_id,)).fetchone()
    if not row:
        return {
            "plan_code": "free",
            "plan_name": PLANS["free"]["name"],
            "status": "active",
            "is_pro": False,
            "provider": "",
            "current_period_end": "",
        }
    plan_code = row["plan_code"] or "free"
    is_pro = plan_code in ("pro_monthly", "pro_annual") and row["status"] == "active"
    return {
        "plan_code": plan_code,
        "plan_name": PLANS.get(plan_code, PLANS["free"])["name"],
        "status": row["status"],
        "is_pro": is_pro,
        "provider": row["provider"] or "",
        "current_period_end": row["current_period_end"] or "",
    }


def activate_membership(
    conn: sqlite3.Connection,
    user_id: int,
    plan_code: str,
    provider: str,
    provider_sub_id: str = "",
) -> Dict[str, Any]:
    days = 365 if plan_code == "pro_annual" else 30 if plan_code == "pro_monthly" else 0
    end_dt = (datetime.now(IST) + timedelta(days=days)).strftime("%Y-%m-%d") if days else ""
    now = now_iso()
    conn.execute(
        """
        INSERT INTO memberships (user_id, plan_code, status, provider, provider_subscription_id, current_period_end, updated_at)
        VALUES (?, ?, 'active', ?, ?, ?, ?)
        ON CONFLICT(user_id) DO UPDATE SET
            plan_code = excluded.plan_code,
            status = 'active',
            provider = excluded.provider,
            provider_subscription_id = excluded.provider_subscription_id,
            current_period_end = excluded.current_period_end,
            updated_at = excluded.updated_at
        """,
        (user_id, plan_code, provider, provider_sub_id, end_dt, now),
    )
    return get_user_membership(conn, user_id)


def cancel_membership(conn: sqlite3.Connection, user_id: int) -> Dict[str, Any]:
    now = now_iso()
    conn.execute(
        "UPDATE memberships SET plan_code = 'free', status = 'active', updated_at = ? WHERE user_id = ?",
        (now, user_id),
    )
    return get_user_membership(conn, user_id)


def get_portal_settings(conn: sqlite3.Connection) -> Dict[str, str]:
    rows = conn.execute("SELECT key, value FROM portal_settings").fetchall()
    return {r["key"]: r["value"] for r in rows}


def update_portal_settings(conn: sqlite3.Connection, updates: Dict[str, str]) -> Dict[str, str]:
    allowed = {"android_apk_url", "desktop_zip_url", "site_base_url", "brand_support_email"}
    now = now_iso()
    for k, v in updates.items():
        if k in allowed:
            conn.execute(
                """
                INSERT INTO portal_settings (key, value, updated_at) VALUES (?, ?, ?)
                ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at
                """,
                (k, str(v or "").strip()[:300], now),
            )
    return get_portal_settings(conn)


def get_revenue_summary(conn: sqlite3.Connection) -> Dict[str, Any]:
    total_users = conn.execute("SELECT COUNT(*) FROM users").fetchone()[0]
    active_pro = conn.execute(
        "SELECT COUNT(*) FROM memberships WHERE plan_code IN ('pro_monthly', 'pro_annual') AND status = 'active'"
    ).fetchone()[0]
    paid_total = conn.execute(
        "SELECT COALESCE(SUM(amount_inr), 0) FROM subscription_orders WHERE status = 'paid'"
    ).fetchone()[0]
    recent_orders = [
        dict(r)
        for r in conn.execute(
            """
            SELECT o.*, u.email, u.full_name
            FROM subscription_orders o
            JOIN users u ON u.id = o.user_id
            ORDER BY o.id DESC LIMIT 15
            """
        ).fetchall()
    ]
    recent_webhooks = [
        dict(r)
        for r in conn.execute(
            "SELECT id, provider, event_id, event_type, processed, received_at FROM webhook_events ORDER BY id DESC LIMIT 10"
        ).fetchall()
    ]
    return {
        "total_users": total_users,
        "active_pro_subscribers": active_pro,
        "gross_revenue_inr": int(paid_total or 0),
        "recent_orders": recent_orders,
        "recent_webhooks": recent_webhooks,
    }
