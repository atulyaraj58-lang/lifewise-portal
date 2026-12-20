"""LIFEWISE INDIA — Production-oriented HTTP Server & REST API."""

import json
import mimetypes
import re
import sqlite3
from http import cookies
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple
from urllib.parse import parse_qs, unquote, urlparse

from backend.auth import (
    check_rate_limit,
    create_session_token,
    hash_password,
    validate_email,
    validate_password_strength,
    verify_password,
    verify_session_token,
)
from backend.billing import get_billing_capabilities, handle_webhook
from backend.config import HOST, PORT, PUBLIC_DIR, SESSION_COOKIE_NAME, SESSION_TTL_SECONDS
from backend.db import (
    db_session,
    init_db,
    now_iso,
    rebuild_search_index,
    search_content,
    today_ist_str,
    touch_user_streak,
)
from backend.mentor import generate_mentor_reply, get_mentor_status

mimetypes.add_type("application/manifest+json", ".webmanifest")
mimetypes.add_type("application/javascript; charset=utf-8", ".js")
mimetypes.add_type("text/css; charset=utf-8", ".css")

SUGGESTED_SEARCHES = [
    "How does insurance work?",
    "What is a PAN card?",
    "How do I get a job?",
    "What happens when I resign?",
    "What is inflation?",
    "How do I travel alone?",
    "What is CIBIL score?",
    "FIR vs police complaint",
]


def _slugify(text: str) -> str:
    slug = re.sub(r"[^a-z0-9]+", "-", (text or "").lower()).strip("-")
    return slug or "item"


def _row_to_user_dict(user_row: sqlite3.Row, profile_row: Optional[sqlite3.Row]) -> Dict[str, Any]:
    profile = {}
    if profile_row:
        profile = {
            "age_group": profile_row["age_group"] or "",
            "education_level": profile_row["education_level"] or "",
            "occupation": profile_row["occupation"] or "",
            "location_state": profile_row["location_state"] or "",
            "location_city": profile_row["location_city"] or "",
            "focus_areas": json.loads(profile_row["focus_areas_json"] or "[]"),
            "life_stage": profile_row["life_stage"] or "",
            "learning_style": profile_row["learning_style"] or "balanced",
        }
    return {
        "id": user_row["id"],
        "email": user_row["email"],
        "full_name": user_row["full_name"],
        "role": user_row["role"],
        "onboarding_completed": bool(user_row["onboarding_completed"]),
        "save_search_history": bool(user_row["save_search_history"]),
        "share_location_context": bool(user_row["share_location_context"]),
        "theme_preference": user_row["theme_preference"] or "light",
        "streak_days": int(user_row["streak_days"] or 0),
        "last_active_date": user_row["last_active_date"],
        "created_at": user_row["created_at"],
        "profile": profile,
    }


def _parse_lesson_row(row: sqlite3.Row) -> Dict[str, Any]:
    d = dict(row)
    d["key_points"] = json.loads(d.pop("key_points_json", "[]") or "[]")
    d["common_mistakes"] = json.loads(d.pop("common_mistakes_json", "[]") or "[]")
    d["procedure_steps"] = json.loads(d.pop("procedure_steps_json", "{}") or "{}")
    d["book_meta"] = json.loads(d.pop("book_meta_json", "{}") or "{}")
    d["quiz_questions"] = json.loads(d.pop("quiz_questions_json", "[]") or "[]")
    d["references"] = json.loads(d.pop("references_json", "[]") or "[]")
    d["related_slugs"] = json.loads(d.pop("related_slugs_json", "[]") or "[]")
    d["tags"] = json.loads(d.pop("tags_json", "[]") or "[]")
    d["is_published"] = bool(d.get("is_published", 1))
    d["is_featured"] = bool(d.get("is_featured", 0))
    return d


def _parse_guide_row(row: sqlite3.Row) -> Dict[str, Any]:
    d = dict(row)
    d["steps"] = json.loads(d.pop("steps_json", "[]") or "[]")
    d["required_docs"] = json.loads(d.pop("required_docs_json", "[]") or "[]")
    d["common_mistakes"] = json.loads(d.pop("common_mistakes_json", "[]") or "[]")
    d["risks_precautions"] = json.loads(d.pop("risks_precautions_json", "[]") or "[]")
    d["official_links"] = json.loads(d.pop("official_links_json", "[]") or "[]")
    d["next_lessons"] = json.loads(d.pop("next_lessons_json", "[]") or "[]")
    d["is_published"] = bool(d.get("is_published", 1))
    return d


class LifewiseHandler(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def log_message(self, format: str, *args: Any) -> None:
        # Clean concise server logs
        pass

    def _send_security_headers(self) -> None:
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("X-Frame-Options", "DENY")
        self.send_header("Referrer-Policy", "strict-origin-when-cross-origin")
        self.send_header("Permissions-Policy", "geolocation=(), microphone=(), camera=()")

    def _send_json(
        self,
        status: int,
        payload: Any,
        extra_headers: Optional[List[Tuple[str, str]]] = None,
    ) -> None:
        conn = getattr(self, "_active_conn", None)
        if conn is not None:
            conn.commit()
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self._send_security_headers()
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(body)))
        if extra_headers:
            for k, v in extra_headers:
                self.send_header(k, v)
        self.end_headers()
        if self.command != "HEAD":
            self.wfile.write(body)

    def _read_raw_body(self, max_bytes: int = 1_048_576) -> bytes:
        length = int(self.headers.get("Content-Length", "0") or "0")
        if length < 0 or length > max_bytes:
            raise ValueError("Request body too large.")
        return self.rfile.read(length) if length > 0 else b""

    def _read_json_body(self) -> Dict[str, Any]:
        raw = self._read_raw_body()
        if not raw:
            return {}
        try:
            data = json.loads(raw.decode("utf-8"))
        except Exception as exc:
            raise ValueError("Malformed JSON request body.") from exc
        if not isinstance(data, dict):
            raise ValueError("JSON body must be an object.")
        return data

    def _client_ip(self) -> str:
        return self.client_address[0] if self.client_address else "unknown"

    def _get_session_auth(self, conn: sqlite3.Connection) -> Tuple[Optional[sqlite3.Row], Optional[Dict[str, Any]]]:
        cookie_header = self.headers.get("Cookie", "")
        if not cookie_header:
            return None, None
        jar = cookies.SimpleCookie()
        try:
            jar.load(cookie_header)
        except Exception:
            return None, None
        morsel = jar.get(SESSION_COOKIE_NAME)
        if not morsel:
            return None, None
        payload = verify_session_token(morsel.value)
        if not payload:
            return None, None
        user_row = conn.execute(
            "SELECT * FROM users WHERE id = ? AND is_active = 1", (payload["uid"],)
        ).fetchone()
        if not user_row:
            return None, None
        if int(user_row["session_version"]) != int(payload.get("sv", -1)):
            return None, None
        return user_row, payload

    def _require_auth(self, conn: sqlite3.Connection, check_csrf: bool = False) -> Optional[Tuple[sqlite3.Row, Dict[str, Any]]]:
        user, payload = self._get_session_auth(conn)
        if not user or not payload:
            self._send_json(401, {"error": "Please sign in to continue."})
            return None
        if check_csrf:
            csrf_hdr = self.headers.get("X-CSRF-Token", "")
            if not csrf_hdr or csrf_hdr != payload.get("csrf"):
                self._send_json(403, {"error": "Security check failed (CSRF). Please refresh and try again."})
                return None
        return user, payload

    def _require_admin(self, conn: sqlite3.Connection, check_csrf: bool = False) -> Optional[Tuple[sqlite3.Row, Dict[str, Any]]]:
        auth = self._require_auth(conn, check_csrf=check_csrf)
        if not auth:
            return None
        user, payload = auth
        if user["role"] != "admin":
            self._send_json(403, {"error": "Administrator permissions are required."})
            return None
        return user, payload

    def _session_cookie_header(self, token: str, clear: bool = False) -> Tuple[str, str]:
        if clear:
            return (
                "Set-Cookie",
                f"{SESSION_COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0",
            )
        return (
            "Set-Cookie",
            f"{SESSION_COOKIE_NAME}={token}; Path=/; HttpOnly; SameSite=Lax; Max-Age={SESSION_TTL_SECONDS}",
        )

    def do_HEAD(self) -> None:
        self.do_GET()

    def do_GET(self) -> None:
        parsed = urlparse(self.path)
        path = parsed.path
        if path.startswith("/api/"):
            self._handle_api("GET", path, parse_qs(parsed.query))
            return
        self._serve_static(path)

    def do_POST(self) -> None:
        parsed = urlparse(self.path)
        if parsed.path.startswith("/api/"):
            self._handle_api("POST", parsed.path, parse_qs(parsed.query))
            return
        self._send_json(404, {"error": "Endpoint not found."})

    def do_PUT(self) -> None:
        parsed = urlparse(self.path)
        if parsed.path.startswith("/api/"):
            self._handle_api("PUT", parsed.path, parse_qs(parsed.query))
            return
        self._send_json(404, {"error": "Endpoint not found."})

    def do_PATCH(self) -> None:
        parsed = urlparse(self.path)
        if parsed.path.startswith("/api/"):
            self._handle_api("PATCH", parsed.path, parse_qs(parsed.query))
            return
        self._send_json(404, {"error": "Endpoint not found."})

    def do_DELETE(self) -> None:
        parsed = urlparse(self.path)
        if parsed.path.startswith("/api/"):
            self._handle_api("DELETE", parsed.path, parse_qs(parsed.query))
            return
        self._send_json(404, {"error": "Endpoint not found."})

    def _serve_static(self, raw_path: str) -> None:
        rel_path = unquote(raw_path).lstrip("/")
        if not rel_path or rel_path == "/":
            rel_path = "index.html"
        target = (PUBLIC_DIR / rel_path).resolve()
        public_root = PUBLIC_DIR.resolve()
        if not str(target).startswith(str(public_root)):
            self._send_json(403, {"error": "Forbidden"})
            return
        if not target.is_file():
            # SPA fallback only for non-asset routes
            if "." not in Path(rel_path).name:
                target = PUBLIC_DIR / "index.html"
            else:
                self._send_json(404, {"error": "Asset not found"})
                return

        mime, _ = mimetypes.guess_type(str(target))
        content_type = mime or "application/octet-stream"
        data = target.read_bytes()
        self.send_response(200)
        self._send_security_headers()
        self.send_header("Content-Type", content_type)
        if target.name in ("sw.js", "index.html"):
            self.send_header("Cache-Control", "no-cache")
        else:
            self.send_header("Cache-Control", "public, max-age=3600")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        if self.command != "HEAD":
            self.wfile.write(data)

    def _handle_api(self, method: str, path: str, qs: Dict[str, List[str]]) -> None:
        self._active_conn = None
        try:
            with db_session() as conn:
                self._active_conn = conn
                # 1. Health & Public Overview
                if method == "GET" and path == "/api/health":
                    self._send_json(
                        200,
                        {
                            "status": "ok",
                            "app": "LIFEWISE INDIA",
                            "mentor": get_mentor_status(),
                            "billing": get_billing_capabilities(),
                        },
                    )
                    return

                if method == "GET" and path == "/api/public/overview":
                    pillars = [
                        {
                            "id": r["id"],
                            "slug": r["slug"],
                            "number": r["number"],
                            "title": r["title"],
                            "tagline": r["tagline"],
                            "icon_name": r["icon_name"],
                        }
                        for r in conn.execute(
                            "SELECT * FROM pillars WHERE is_active = 1 ORDER BY sort_order, number"
                        ).fetchall()
                    ]
                    featured = [
                        {
                            "slug": r["slug"],
                            "title": r["title"],
                            "subtitle": r["subtitle"],
                            "format": r["format"],
                            "read_minutes": r["read_minutes"],
                            "pillar_title": r["pillar_title"],
                            "pillar_number": r["pillar_number"],
                        }
                        for r in conn.execute(
                            """
                            SELECT l.slug, l.title, l.subtitle, l.format, l.read_minutes,
                                   p.title AS pillar_title, p.number AS pillar_number
                            FROM lessons l
                            JOIN pillars p ON p.id = l.pillar_id
                            WHERE l.is_published = 1 AND l.is_featured = 1
                            ORDER BY l.id LIMIT 6
                            """
                        ).fetchall()
                    ]
                    guides = [
                        {
                            "slug": r["slug"],
                            "title": r["title"],
                            "subtitle": r["subtitle"],
                            "category_tag": r["category_tag"],
                        }
                        for r in conn.execute(
                            "SELECT slug, title, subtitle, category_tag FROM situation_guides WHERE is_published = 1 ORDER BY sort_order LIMIT 6"
                        ).fetchall()
                    ]
                    daily = self._get_todays_insight(conn)
                    stats = {
                        "pillars": conn.execute("SELECT COUNT(*) FROM pillars WHERE is_active = 1").fetchone()[0],
                        "lessons": conn.execute("SELECT COUNT(*) FROM lessons WHERE is_published = 1").fetchone()[0],
                        "guides": conn.execute("SELECT COUNT(*) FROM situation_guides WHERE is_published = 1").fetchone()[0],
                    }
                    self._send_json(
                        200,
                        {
                            "pillars": pillars,
                            "featured_lessons": featured,
                            "sample_guides": guides,
                            "daily_insight": daily,
                            "stats": stats,
                        },
                    )
                    return

                # 2. Authentication
                if method == "GET" and path == "/api/auth/me":
                    user, payload = self._get_session_auth(conn)
                    if not user or not payload:
                        self._send_json(200, {"authenticated": False, "user": None})
                        return
                    touch_user_streak(conn, user["id"])
                    user = conn.execute("SELECT * FROM users WHERE id = ?", (user["id"],)).fetchone()
                    profile = conn.execute("SELECT * FROM user_profiles WHERE user_id = ?", (user["id"],)).fetchone()
                    self._send_json(
                        200,
                        {
                            "authenticated": True,
                            "csrf_token": payload["csrf"],
                            "user": _row_to_user_dict(user, profile),
                            "mentor": get_mentor_status(),
                            "billing": get_billing_capabilities(),
                        },
                    )
                    return

                if method == "POST" and path == "/api/auth/register":
                    if not check_rate_limit(f"auth:{self._client_ip()}", 25, 60):
                        self._send_json(429, {"error": "Too many attempts. Please wait a minute and try again."})
                        return
                    data = self._read_json_body()
                    full_name = (data.get("full_name") or "").strip()
                    if len(full_name) < 2 or len(full_name) > 80:
                        self._send_json(400, {"error": "Please enter your name (2–80 characters)."})
                        return
                    email = validate_email(data.get("email", ""))
                    if not email:
                        self._send_json(400, {"error": "Please enter a valid email address."})
                        return
                    pw_err = validate_password_strength(data.get("password", ""))
                    if pw_err:
                        self._send_json(400, {"error": pw_err})
                        return
                    if conn.execute("SELECT id FROM users WHERE email = ?", (email,)).fetchone():
                        self._send_json(409, {"error": "An account with this email already exists. Try signing in."})
                        return

                    now = now_iso()
                    cur = conn.execute(
                        """
                        INSERT INTO users (email, full_name, password_hash, role, onboarding_completed, created_at, last_active_date, streak_days)
                        VALUES (?, ?, ?, 'learner', 0, ?, ?, 1)
                        """,
                        (email, full_name, hash_password(data["password"]), now, today_ist_str()),
                    )
                    uid = cur.lastrowid
                    conn.execute(
                        "INSERT INTO user_profiles (user_id, updated_at) VALUES (?, ?)", (uid, now)
                    )
                    conn.execute(
                        "INSERT INTO memberships (user_id, plan_code, status, updated_at) VALUES (?, 'free', 'active', ?)",
                        (uid, now),
                    )
                    user = conn.execute("SELECT * FROM users WHERE id = ?", (uid,)).fetchone()
                    profile = conn.execute("SELECT * FROM user_profiles WHERE user_id = ?", (uid,)).fetchone()
                    token, csrf = create_session_token(uid, user["session_version"])
                    self._send_json(
                        201,
                        {
                            "authenticated": True,
                            "csrf_token": csrf,
                            "user": _row_to_user_dict(user, profile),
                            "mentor": get_mentor_status(),
                        },
                        [self._session_cookie_header(token)],
                    )
                    return

                if method == "POST" and path == "/api/auth/login":
                    if not check_rate_limit(f"auth:{self._client_ip()}", 25, 60):
                        self._send_json(429, {"error": "Too many sign-in attempts. Please wait a minute."})
                        return
                    data = self._read_json_body()
                    email = validate_email(data.get("email", ""))
                    password = data.get("password", "")
                    if not email or not password:
                        self._send_json(400, {"error": "Email and password are required."})
                        return
                    user = conn.execute("SELECT * FROM users WHERE email = ?", (email,)).fetchone()
                    if not user or not user["is_active"] or not verify_password(password, user["password_hash"]):
                        self._send_json(401, {"error": "Invalid email or password."})
                        return
                    touch_user_streak(conn, user["id"])
                    user = conn.execute("SELECT * FROM users WHERE id = ?", (user["id"],)).fetchone()
                    profile = conn.execute("SELECT * FROM user_profiles WHERE user_id = ?", (user["id"],)).fetchone()
                    token, csrf = create_session_token(user["id"], user["session_version"])
                    self._send_json(
                        200,
                        {
                            "authenticated": True,
                            "csrf_token": csrf,
                            "user": _row_to_user_dict(user, profile),
                            "mentor": get_mentor_status(),
                        },
                        [self._session_cookie_header(token)],
                    )
                    return

                if method == "POST" and path == "/api/auth/logout":
                    self._send_json(200, {"authenticated": False}, [self._session_cookie_header("", clear=True)])
                    return

                # Billing webhook skeleton (Phase 2+)
                if method == "POST" and path.startswith("/api/billing/webhook/"):
                    provider = path.split("/api/billing/webhook/", 1)[1].strip("/")
                    raw = self._read_raw_body()
                    hdrs = {k.lower(): v for k, v in self.headers.items()}
                    status, res = handle_webhook(conn, provider, raw, hdrs)
                    self._send_json(status, res)
                    return

                # 3. Profile, Onboarding & Privacy
                if method == "PUT" and path == "/api/profile/onboarding":
                    auth = self._require_auth(conn, check_csrf=True)
                    if not auth:
                        return
                    user, _ = auth
                    data = self._read_json_body()
                    focus_areas = data.get("focus_areas", [])
                    if not isinstance(focus_areas, list):
                        focus_areas = []
                    now = now_iso()
                    conn.execute(
                        """
                        UPDATE user_profiles
                        SET age_group = ?, education_level = ?, occupation = ?,
                            location_state = ?, location_city = ?, focus_areas_json = ?,
                            life_stage = ?, learning_style = ?, updated_at = ?
                        WHERE user_id = ?
                        """,
                        (
                            str(data.get("age_group", ""))[:40],
                            str(data.get("education_level", ""))[:60],
                            str(data.get("occupation", ""))[:60],
                            str(data.get("location_state", ""))[:60],
                            str(data.get("location_city", ""))[:60],
                            json.dumps([str(x) for x in focus_areas[:17]]),
                            str(data.get("life_stage", ""))[:80],
                            str(data.get("learning_style", "balanced"))[:40],
                            now,
                            user["id"],
                        ),
                    )
                    conn.execute("UPDATE users SET onboarding_completed = 1 WHERE id = ?", (user["id"],))
                    u = conn.execute("SELECT * FROM users WHERE id = ?", (user["id"],)).fetchone()
                    p = conn.execute("SELECT * FROM user_profiles WHERE user_id = ?", (user["id"],)).fetchone()
                    self._send_json(200, {"user": _row_to_user_dict(u, p)})
                    return

                if method == "PUT" and path == "/api/profile/settings":
                    auth = self._require_auth(conn, check_csrf=True)
                    if not auth:
                        return
                    user, _ = auth
                    data = self._read_json_body()
                    full_name = str(data.get("full_name", user["full_name"])).strip()
                    if len(full_name) < 2 or len(full_name) > 80:
                        self._send_json(400, {"error": "Name must be 2–80 characters."})
                        return
                    theme = data.get("theme_preference", user["theme_preference"])
                    if theme not in ("light", "dark", "system"):
                        theme = "light"
                    save_hist = 1 if data.get("save_search_history", bool(user["save_search_history"])) else 0
                    share_loc = 1 if data.get("share_location_context", bool(user["share_location_context"])) else 0
                    conn.execute(
                        """
                        UPDATE users
                        SET full_name = ?, theme_preference = ?, save_search_history = ?, share_location_context = ?
                        WHERE id = ?
                        """,
                        (full_name, theme, save_hist, share_loc, user["id"]),
                    )
                    if "profile" in data and isinstance(data["profile"], dict):
                        pr = data["profile"]
                        focus = pr.get("focus_areas", [])
                        conn.execute(
                            """
                            UPDATE user_profiles
                            SET age_group = ?, education_level = ?, occupation = ?,
                                location_state = ?, location_city = ?, focus_areas_json = ?,
                                life_stage = ?, learning_style = ?, updated_at = ?
                            WHERE user_id = ?
                            """,
                            (
                                str(pr.get("age_group", ""))[:40],
                                str(pr.get("education_level", ""))[:60],
                                str(pr.get("occupation", ""))[:60],
                                str(pr.get("location_state", ""))[:60] if share_loc else "",
                                str(pr.get("location_city", ""))[:60] if share_loc else "",
                                json.dumps([str(x) for x in (focus if isinstance(focus, list) else [])[:17]]),
                                str(pr.get("life_stage", ""))[:80],
                                str(pr.get("learning_style", "balanced"))[:40],
                                now_iso(),
                                user["id"],
                            ),
                        )
                    u = conn.execute("SELECT * FROM users WHERE id = ?", (user["id"],)).fetchone()
                    p = conn.execute("SELECT * FROM user_profiles WHERE user_id = ?", (user["id"],)).fetchone()
                    self._send_json(200, {"user": _row_to_user_dict(u, p)})
                    return

                if method == "POST" and path == "/api/profile/password":
                    auth = self._require_auth(conn, check_csrf=True)
                    if not auth:
                        return
                    user, _ = auth
                    data = self._read_json_body()
                    if not verify_password(data.get("current_password", ""), user["password_hash"]):
                        self._send_json(400, {"error": "Current password is incorrect."})
                        return
                    err = validate_password_strength(data.get("new_password", ""))
                    if err:
                        self._send_json(400, {"error": err})
                        return
                    new_sv = int(user["session_version"]) + 1
                    conn.execute(
                        "UPDATE users SET password_hash = ?, session_version = ? WHERE id = ?",
                        (hash_password(data["new_password"]), new_sv, user["id"]),
                    )
                    token, csrf = create_session_token(user["id"], new_sv)
                    self._send_json(
                        200,
                        {"message": "Password updated securely.", "csrf_token": csrf},
                        [self._session_cookie_header(token)],
                    )
                    return

                if method == "POST" and path == "/api/profile/revoke-sessions":
                    auth = self._require_auth(conn, check_csrf=True)
                    if not auth:
                        return
                    user, _ = auth
                    new_sv = int(user["session_version"]) + 1
                    conn.execute("UPDATE users SET session_version = ? WHERE id = ?", (new_sv, user["id"]))
                    token, csrf = create_session_token(user["id"], new_sv)
                    self._send_json(
                        200,
                        {"message": "All other device sessions signed out.", "csrf_token": csrf},
                        [self._session_cookie_header(token)],
                    )
                    return

                if method == "GET" and path == "/api/profile/export":
                    auth = self._require_auth(conn)
                    if not auth:
                        return
                    user, _ = auth
                    profile = conn.execute("SELECT * FROM user_profiles WHERE user_id = ?", (user["id"],)).fetchone()
                    progress = [
                        dict(r)
                        for r in conn.execute(
                            """
                            SELECT l.slug, l.title, p.status, p.quiz_score, p.quiz_total, p.completed_at, p.last_viewed_at
                            FROM user_lesson_progress p
                            JOIN lessons l ON l.id = p.lesson_id
                            WHERE p.user_id = ?
                            """,
                            (user["id"],),
                        ).fetchall()
                    ]
                    bookmarks = [dict(r) for r in conn.execute("SELECT item_type, item_id, created_at FROM bookmarks WHERE user_id = ?", (user["id"],)).fetchall()]
                    goals = [dict(r) for r in conn.execute("SELECT title, pillar_slug, target_date, is_completed, created_at FROM personal_goals WHERE user_id = ?", (user["id"],)).fetchall()]
                    history = [dict(r) for r in conn.execute("SELECT query, created_at FROM search_history WHERE user_id = ?", (user["id"],)).fetchall()]
                    convos = []
                    for c in conn.execute("SELECT id, title, created_at FROM ai_conversations WHERE user_id = ?", (user["id"],)).fetchall():
                        msgs = [dict(m) for m in conn.execute("SELECT role, content, created_at FROM ai_messages WHERE conversation_id = ?", (c["id"],)).fetchall()]
                        convos.append({"title": c["title"], "created_at": c["created_at"], "messages": msgs})
                    export_payload = {
                        "exported_at": now_iso(),
                        "account": _row_to_user_dict(user, profile),
                        "lesson_progress": progress,
                        "bookmarks": bookmarks,
                        "personal_goals": goals,
                        "search_history": history,
                        "mentor_conversations": convos,
                    }
                    self._send_json(200, export_payload)
                    return

                if method == "DELETE" and path == "/api/profile/account":
                    auth = self._require_auth(conn, check_csrf=True)
                    if not auth:
                        return
                    user, _ = auth
                    data = self._read_json_body()
                    if not verify_password(data.get("password", ""), user["password_hash"]):
                        self._send_json(400, {"error": "Password confirmation failed. Account not deleted."})
                        return
                    conn.execute("DELETE FROM users WHERE id = ?", (user["id"],))
                    self._send_json(
                        200,
                        {"message": "Your account and all personal data have been permanently deleted."},
                        [self._session_cookie_header("", clear=True)],
                    )
                    return

                # 4. Dashboard
                if method == "GET" and path == "/api/dashboard":
                    auth = self._require_auth(conn)
                    if not auth:
                        return
                    user, _ = auth
                    self._send_json(200, self._build_dashboard_payload(conn, user))
                    return

                # 5. Pillars & Curriculum
                if method == "GET" and path == "/api/pillars":
                    user, _ = self._get_session_auth(conn)
                    pillars = self._list_pillars_with_progress(conn, user["id"] if user else None)
                    self._send_json(200, {"pillars": pillars})
                    return

                if method == "GET" and path.startswith("/api/pillars/"):
                    slug = path.split("/api/pillars/", 1)[1].strip("/")
                    user, _ = self._get_session_auth(conn)
                    p = conn.execute("SELECT * FROM pillars WHERE slug = ? AND is_active = 1", (slug,)).fetchone()
                    if not p:
                        self._send_json(404, {"error": "Pillar not found."})
                        return
                    lessons = self._list_lessons(conn, pillar_id=p["id"], user_id=user["id"] if user else None)
                    pillar_dict = dict(p)
                    pillar_dict["subcategories"] = json.loads(pillar_dict.pop("subcategories_json", "[]") or "[]")
                    self._send_json(200, {"pillar": pillar_dict, "lessons": lessons})
                    return

                # 6. Lessons
                if method == "GET" and path == "/api/lessons":
                    user, _ = self._get_session_auth(conn)
                    fmt = (qs.get("format", [""])[0] or "").strip()
                    pillar_slug = (qs.get("pillar", [""])[0] or "").strip()
                    diff = (qs.get("difficulty", [""])[0] or "").strip()
                    pillar_id = None
                    if pillar_slug:
                        pr = conn.execute("SELECT id FROM pillars WHERE slug = ?", (pillar_slug,)).fetchone()
                        if pr:
                            pillar_id = pr["id"]
                    lessons = self._list_lessons(
                        conn,
                        pillar_id=pillar_id,
                        fmt=fmt,
                        difficulty=diff,
                        user_id=user["id"] if user else None,
                    )
                    self._send_json(200, {"lessons": lessons})
                    return

                if method == "GET" and re.match(r"^/api/lessons/[^/]+$", path):
                    slug = path.split("/api/lessons/", 1)[1].strip("/")
                    user, _ = self._get_session_auth(conn)
                    row = conn.execute(
                        """
                        SELECT l.*, p.slug AS pillar_slug, p.number AS pillar_number, p.title AS pillar_title
                        FROM lessons l
                        JOIN pillars p ON p.id = l.pillar_id
                        WHERE l.slug = ? AND l.is_published = 1
                        """,
                        (slug,),
                    ).fetchone()
                    if not row:
                        self._send_json(404, {"error": "Lesson not found."})
                        return
                    conn.execute("UPDATE lessons SET view_count = view_count + 1 WHERE id = ?", (row["id"],))
                    lesson = _parse_lesson_row(row)
                    lesson["bookmarked"] = False
                    lesson["user_status"] = None
                    lesson["quiz_score"] = None
                    if user:
                        now = now_iso()
                        existing_prog = conn.execute(
                            "SELECT * FROM user_lesson_progress WHERE user_id = ? AND lesson_id = ?",
                            (user["id"], row["id"]),
                        ).fetchone()
                        if existing_prog:
                            conn.execute(
                                "UPDATE user_lesson_progress SET view_count = view_count + 1, last_viewed_at = ? WHERE user_id = ? AND lesson_id = ?",
                                (now, user["id"], row["id"]),
                            )
                            lesson["user_status"] = existing_prog["status"]
                            lesson["quiz_score"] = existing_prog["quiz_score"]
                        else:
                            conn.execute(
                                """
                                INSERT INTO user_lesson_progress (user_id, lesson_id, status, view_count, first_viewed_at, last_viewed_at)
                                VALUES (?, ?, 'viewed', 1, ?, ?)
                                """,
                                (user["id"], row["id"], now, now),
                            )
                            lesson["user_status"] = "viewed"
                        bm = conn.execute(
                            "SELECT id FROM bookmarks WHERE user_id = ? AND item_type = 'lesson' AND item_id = ?",
                            (user["id"], row["id"]),
                        ).fetchone()
                        lesson["bookmarked"] = bool(bm)

                    related = []
                    if lesson["related_slugs"]:
                        placeholders = ",".join("?" for _ in lesson["related_slugs"])
                        rel_rows = conn.execute(
                            f"""
                            SELECT l.slug, l.title, l.format, l.read_minutes, p.title AS pillar_title
                            FROM lessons l JOIN pillars p ON p.id = l.pillar_id
                            WHERE l.is_published = 1 AND l.slug IN ({placeholders})
                            """,
                            lesson["related_slugs"],
                        ).fetchall()
                        related = [dict(r) for r in rel_rows]
                    if not related:
                        rel_rows = conn.execute(
                            """
                            SELECT l.slug, l.title, l.format, l.read_minutes, p.title AS pillar_title
                            FROM lessons l JOIN pillars p ON p.id = l.pillar_id
                            WHERE l.is_published = 1 AND l.pillar_id = ? AND l.id != ?
                            LIMIT 3
                            """,
                            (row["pillar_id"], row["id"]),
                        ).fetchall()
                        related = [dict(r) for r in rel_rows]
                    lesson["related_lessons"] = related
                    self._send_json(200, {"lesson": lesson})
                    return

                if method == "POST" and re.match(r"^/api/lessons/[^/]+/complete$", path):
                    auth = self._require_auth(conn, check_csrf=True)
                    if not auth:
                        return
                    user, _ = auth
                    slug = path.split("/api/lessons/", 1)[1].rsplit("/complete", 1)[0]
                    row = conn.execute("SELECT id FROM lessons WHERE slug = ? AND is_published = 1", (slug,)).fetchone()
                    if not row:
                        self._send_json(404, {"error": "Lesson not found."})
                        return
                    data = self._read_json_body()
                    quiz_score = data.get("quiz_score")
                    quiz_total = data.get("quiz_total")
                    now = now_iso()
                    existing = conn.execute(
                        "SELECT * FROM user_lesson_progress WHERE user_id = ? AND lesson_id = ?",
                        (user["id"], row["id"]),
                    ).fetchone()
                    if existing:
                        conn.execute(
                            """
                            UPDATE user_lesson_progress
                            SET status = 'completed',
                                quiz_score = COALESCE(?, quiz_score),
                                quiz_total = COALESCE(?, quiz_total),
                                last_viewed_at = ?,
                                completed_at = COALESCE(completed_at, ?)
                            WHERE user_id = ? AND lesson_id = ?
                            """,
                            (quiz_score, quiz_total, now, now, user["id"], row["id"]),
                        )
                    else:
                        conn.execute(
                            """
                            INSERT INTO user_lesson_progress
                            (user_id, lesson_id, status, quiz_score, quiz_total, view_count, first_viewed_at, last_viewed_at, completed_at)
                            VALUES (?, ?, 'completed', ?, ?, 1, ?, ?, ?)
                            """,
                            (user["id"], row["id"], quiz_score, quiz_total, now, now, now),
                        )
                    touch_user_streak(conn, user["id"])
                    self._send_json(200, {"status": "completed", "quiz_score": quiz_score, "quiz_total": quiz_total})
                    return

                # 7. Situation Guides ("WHAT SHOULD I DO?")
                if method == "GET" and path == "/api/guides":
                    user, _ = self._get_session_auth(conn)
                    rows = conn.execute(
                        "SELECT * FROM situation_guides WHERE is_published = 1 ORDER BY sort_order, id"
                    ).fetchall()
                    prog_map = {}
                    bm_set = set()
                    if user:
                        for pr in conn.execute(
                            "SELECT guide_id, checked_steps_json, completed FROM user_guide_progress WHERE user_id = ?",
                            (user["id"],),
                        ).fetchall():
                            prog_map[pr["guide_id"]] = {
                                "checked_steps": json.loads(pr["checked_steps_json"] or "[]"),
                                "completed": bool(pr["completed"]),
                            }
                        for b in conn.execute(
                            "SELECT item_id FROM bookmarks WHERE user_id = ? AND item_type = 'guide'",
                            (user["id"],),
                        ).fetchall():
                            bm_set.add(b["item_id"])
                    guides = []
                    for r in rows:
                        g = _parse_guide_row(r)
                        g["progress"] = prog_map.get(r["id"], {"checked_steps": [], "completed": False})
                        g["bookmarked"] = r["id"] in bm_set
                        guides.append(g)
                    self._send_json(200, {"guides": guides})
                    return

                if method == "GET" and re.match(r"^/api/guides/[^/]+$", path):
                    slug = path.split("/api/guides/", 1)[1].strip("/")
                    user, _ = self._get_session_auth(conn)
                    r = conn.execute(
                        "SELECT * FROM situation_guides WHERE slug = ? AND is_published = 1", (slug,)
                    ).fetchone()
                    if not r:
                        self._send_json(404, {"error": "Situation guide not found."})
                        return
                    g = _parse_guide_row(r)
                    g["progress"] = {"checked_steps": [], "completed": False}
                    g["bookmarked"] = False
                    if user:
                        pr = conn.execute(
                            "SELECT checked_steps_json, completed FROM user_guide_progress WHERE user_id = ? AND guide_id = ?",
                            (user["id"], r["id"]),
                        ).fetchone()
                        if pr:
                            g["progress"] = {
                                "checked_steps": json.loads(pr["checked_steps_json"] or "[]"),
                                "completed": bool(pr["completed"]),
                            }
                        bm = conn.execute(
                            "SELECT id FROM bookmarks WHERE user_id = ? AND item_type = 'guide' AND item_id = ?",
                            (user["id"], r["id"]),
                        ).fetchone()
                        g["bookmarked"] = bool(bm)
                    # Resolve linked next lessons
                    next_lessons_meta = []
                    if g["next_lessons"]:
                        placeholders = ",".join("?" for _ in g["next_lessons"])
                        rows = conn.execute(
                            f"""
                            SELECT l.slug, l.title, l.format, l.read_minutes, p.title AS pillar_title
                            FROM lessons l JOIN pillars p ON p.id = l.pillar_id
                            WHERE l.is_published = 1 AND l.slug IN ({placeholders})
                            """,
                            g["next_lessons"],
                        ).fetchall()
                        next_lessons_meta = [dict(x) for x in rows]
                    g["next_lesson_cards"] = next_lessons_meta
                    self._send_json(200, {"guide": g})
                    return

                if method == "PUT" and re.match(r"^/api/guides/[^/]+/progress$", path):
                    auth = self._require_auth(conn, check_csrf=True)
                    if not auth:
                        return
                    user, _ = auth
                    slug = path.split("/api/guides/", 1)[1].rsplit("/progress", 1)[0]
                    r = conn.execute("SELECT id, steps_json FROM situation_guides WHERE slug = ?", (slug,)).fetchone()
                    if not r:
                        self._send_json(404, {"error": "Situation guide not found."})
                        return
                    data = self._read_json_body()
                    checked = data.get("checked_steps", [])
                    if not isinstance(checked, list):
                        checked = []
                    steps = json.loads(r["steps_json"] or "[]")
                    completed = 1 if steps and len(checked) >= len(steps) else 0
                    conn.execute(
                        """
                        INSERT INTO user_guide_progress (user_id, guide_id, checked_steps_json, completed, updated_at)
                        VALUES (?, ?, ?, ?, ?)
                        ON CONFLICT(user_id, guide_id) DO UPDATE SET
                            checked_steps_json = excluded.checked_steps_json,
                            completed = excluded.completed,
                            updated_at = excluded.updated_at
                        """,
                        (user["id"], r["id"], json.dumps(checked), completed, now_iso()),
                    )
                    touch_user_streak(conn, user["id"])
                    self._send_json(200, {"checked_steps": checked, "completed": bool(completed)})
                    return

                # 8. Global Search & History
                if method == "GET" and path == "/api/search":
                    user, _ = self._get_session_auth(conn)
                    q = (qs.get("q", [""])[0] or "").strip()
                    fmt = (qs.get("format", [""])[0] or "").strip()
                    if not q:
                        history = []
                        if user:
                            history = [
                                r["query"]
                                for r in conn.execute(
                                    "SELECT query FROM search_history WHERE user_id = ? ORDER BY id DESC LIMIT 8",
                                    (user["id"],),
                                ).fetchall()
                            ]
                        self._send_json(
                            200,
                            {
                                "query": "",
                                "results": {"lessons": [], "guides": [], "topics": []},
                                "suggested_searches": SUGGESTED_SEARCHES,
                                "history": history,
                            },
                        )
                        return

                    results = search_content(conn, q, format_filter=fmt)
                    total = len(results["lessons"]) + len(results["guides"]) + len(results["topics"])
                    if user and user["save_search_history"] and len(q) >= 2:
                        # Avoid duplicate back-to-back identical queries
                        last = conn.execute(
                            "SELECT query FROM search_history WHERE user_id = ? ORDER BY id DESC LIMIT 1",
                            (user["id"],),
                        ).fetchone()
                        if not last or last["query"].lower() != q.lower():
                            conn.execute(
                                "INSERT INTO search_history (user_id, query, results_count, created_at) VALUES (?, ?, ?, ?)",
                                (user["id"], q[:120], total, now_iso()),
                            )
                    self._send_json(
                        200,
                        {
                            "query": q,
                            "results": results,
                            "suggested_searches": SUGGESTED_SEARCHES,
                        },
                    )
                    return

                if method == "GET" and path == "/api/search/history":
                    auth = self._require_auth(conn)
                    if not auth:
                        return
                    user, _ = auth
                    rows = conn.execute(
                        "SELECT id, query, results_count, created_at FROM search_history WHERE user_id = ? ORDER BY id DESC LIMIT 20",
                        (user["id"],),
                    ).fetchall()
                    self._send_json(200, {"history": [dict(r) for r in rows]})
                    return

                if method == "DELETE" and path == "/api/search/history":
                    auth = self._require_auth(conn, check_csrf=True)
                    if not auth:
                        return
                    user, _ = auth
                    conn.execute("DELETE FROM search_history WHERE user_id = ?", (user["id"],))
                    self._send_json(200, {"message": "Search history cleared."})
                    return

                # 9. Bookmarks & Personal Goals
                if method == "GET" and path == "/api/bookmarks":
                    auth = self._require_auth(conn)
                    if not auth:
                        return
                    user, _ = auth
                    self._send_json(200, {"bookmarks": self._list_user_bookmarks(conn, user["id"])})
                    return

                if method == "POST" and path == "/api/bookmarks/toggle":
                    auth = self._require_auth(conn, check_csrf=True)
                    if not auth:
                        return
                    user, _ = auth
                    data = self._read_json_body()
                    item_type = data.get("item_type")
                    item_id = int(data.get("item_id") or 0)
                    if item_type not in ("lesson", "guide") or item_id <= 0:
                        self._send_json(400, {"error": "Invalid bookmark target."})
                        return
                    existing = conn.execute(
                        "SELECT id FROM bookmarks WHERE user_id = ? AND item_type = ? AND item_id = ?",
                        (user["id"], item_type, item_id),
                    ).fetchone()
                    if existing:
                        conn.execute("DELETE FROM bookmarks WHERE id = ?", (existing["id"],))
                        self._send_json(200, {"bookmarked": False})
                    else:
                        conn.execute(
                            "INSERT INTO bookmarks (user_id, item_type, item_id, created_at) VALUES (?, ?, ?, ?)",
                            (user["id"], item_type, item_id, now_iso()),
                        )
                        self._send_json(200, {"bookmarked": True})
                    return

                if method == "GET" and path == "/api/goals":
                    auth = self._require_auth(conn)
                    if not auth:
                        return
                    user, _ = auth
                    rows = conn.execute(
                        "SELECT * FROM personal_goals WHERE user_id = ? ORDER BY is_completed ASC, id DESC",
                        (user["id"],),
                    ).fetchall()
                    self._send_json(200, {"goals": [dict(r) for r in rows]})
                    return

                if method == "POST" and path == "/api/goals":
                    auth = self._require_auth(conn, check_csrf=True)
                    if not auth:
                        return
                    user, _ = auth
                    data = self._read_json_body()
                    title = str(data.get("title", "")).strip()
                    if len(title) < 2 or len(title) > 160:
                        self._send_json(400, {"error": "Goal title must be 2–160 characters."})
                        return
                    cur = conn.execute(
                        "INSERT INTO personal_goals (user_id, title, pillar_slug, target_date, is_completed, created_at) VALUES (?, ?, ?, ?, 0, ?)",
                        (
                            user["id"],
                            title,
                            str(data.get("pillar_slug", ""))[:60],
                            str(data.get("target_date", ""))[:20],
                            now_iso(),
                        ),
                    )
                    row = conn.execute("SELECT * FROM personal_goals WHERE id = ?", (cur.lastrowid,)).fetchone()
                    self._send_json(201, {"goal": dict(row)})
                    return

                if method == "PATCH" and re.match(r"^/api/goals/\d+$", path):
                    auth = self._require_auth(conn, check_csrf=True)
                    if not auth:
                        return
                    user, _ = auth
                    gid = int(path.rsplit("/", 1)[1])
                    existing = conn.execute(
                        "SELECT * FROM personal_goals WHERE id = ? AND user_id = ?", (gid, user["id"])
                    ).fetchone()
                    if not existing:
                        self._send_json(404, {"error": "Goal not found."})
                        return
                    data = self._read_json_body()
                    is_comp = 1 if data.get("is_completed", not bool(existing["is_completed"])) else 0
                    title = str(data.get("title", existing["title"])).strip()[:160]
                    conn.execute(
                        "UPDATE personal_goals SET is_completed = ?, title = ? WHERE id = ?",
                        (is_comp, title, gid),
                    )
                    row = conn.execute("SELECT * FROM personal_goals WHERE id = ?", (gid,)).fetchone()
                    self._send_json(200, {"goal": dict(row)})
                    return

                if method == "DELETE" and re.match(r"^/api/goals/\d+$", path):
                    auth = self._require_auth(conn, check_csrf=True)
                    if not auth:
                        return
                    user, _ = auth
                    gid = int(path.rsplit("/", 1)[1])
                    conn.execute("DELETE FROM personal_goals WHERE id = ? AND user_id = ?", (gid, user["id"]))
                    self._send_json(200, {"deleted": True})
                    return

                # 10. LIFE MENTOR (AI Assistant)
                if method == "GET" and path == "/api/mentor/conversations":
                    auth = self._require_auth(conn)
                    if not auth:
                        return
                    user, _ = auth
                    rows = conn.execute(
                        "SELECT * FROM ai_conversations WHERE user_id = ? ORDER BY updated_at DESC, id DESC",
                        (user["id"],),
                    ).fetchall()
                    self._send_json(
                        200,
                        {"conversations": [dict(r) for r in rows], "mentor": get_mentor_status()},
                    )
                    return

                if method == "POST" and path == "/api/mentor/conversations":
                    auth = self._require_auth(conn, check_csrf=True)
                    if not auth:
                        return
                    user, _ = auth
                    data = self._read_json_body()
                    title = str(data.get("title", "New Conversation")).strip()[:100] or "New Conversation"
                    now = now_iso()
                    cur = conn.execute(
                        "INSERT INTO ai_conversations (user_id, title, created_at, updated_at) VALUES (?, ?, ?, ?)",
                        (user["id"], title, now, now),
                    )
                    convo = conn.execute("SELECT * FROM ai_conversations WHERE id = ?", (cur.lastrowid,)).fetchone()
                    self._send_json(201, {"conversation": dict(convo)})
                    return

                if method == "GET" and re.match(r"^/api/mentor/conversations/\d+$", path):
                    auth = self._require_auth(conn)
                    if not auth:
                        return
                    user, _ = auth
                    cid = int(path.rsplit("/", 1)[1])
                    convo = conn.execute(
                        "SELECT * FROM ai_conversations WHERE id = ? AND user_id = ?", (cid, user["id"])
                    ).fetchone()
                    if not convo:
                        self._send_json(404, {"error": "Conversation not found."})
                        return
                    msgs = []
                    for m in conn.execute(
                        "SELECT * FROM ai_messages WHERE conversation_id = ? ORDER BY id ASC", (cid,)
                    ).fetchall():
                        d = dict(m)
                        d["citations"] = json.loads(d.pop("citations_json", "[]") or "[]")
                        msgs.append(d)
                    self._send_json(200, {"conversation": dict(convo), "messages": msgs, "mentor": get_mentor_status()})
                    return

                if method == "POST" and re.match(r"^/api/mentor/conversations/\d+/messages$", path):
                    auth = self._require_auth(conn, check_csrf=True)
                    if not auth:
                        return
                    user, _ = auth
                    cid = int(path.split("/api/mentor/conversations/", 1)[1].split("/")[0])
                    convo = conn.execute(
                        "SELECT * FROM ai_conversations WHERE id = ? AND user_id = ?", (cid, user["id"])
                    ).fetchone()
                    if not convo:
                        self._send_json(404, {"error": "Conversation not found."})
                        return
                    data = self._read_json_body()
                    question = str(data.get("content", "")).strip()
                    if not question or len(question) > 2000:
                        self._send_json(400, {"error": "Please enter a question (1–2000 characters)."})
                        return

                    history = [
                        {"role": m["role"], "content": m["content"]}
                        for m in conn.execute(
                            "SELECT role, content FROM ai_messages WHERE conversation_id = ? ORDER BY id ASC",
                            (cid,),
                        ).fetchall()
                    ]
                    profile_row = conn.execute("SELECT * FROM user_profiles WHERE user_id = ?", (user["id"],)).fetchone()
                    u_ctx = dict(profile_row) if profile_row else {}
                    if not user["share_location_context"]:
                        u_ctx["location_state"] = ""
                        u_ctx["location_city"] = ""

                    now = now_iso()
                    conn.execute(
                        "INSERT INTO ai_messages (conversation_id, role, content, created_at) VALUES (?, 'user', ?, ?)",
                        (cid, question, now),
                    )
                    if convo["title"] == "New Conversation":
                        new_title = question[:64] + ("..." if len(question) > 64 else "")
                        conn.execute(
                            "UPDATE ai_conversations SET title = ?, updated_at = ? WHERE id = ?",
                            (new_title, now, cid),
                        )

                    reply = generate_mentor_reply(conn, question, history, u_ctx)
                    now2 = now_iso()
                    cur = conn.execute(
                        """
                        INSERT INTO ai_messages (conversation_id, role, content, citations_json, provider, created_at)
                        VALUES (?, 'assistant', ?, ?, ?, ?)
                        """,
                        (cid, reply["content"], json.dumps(reply["citations"]), reply["provider"], now2),
                    )
                    conn.execute("UPDATE ai_conversations SET updated_at = ? WHERE id = ?", (now2, cid))
                    assistant_row = conn.execute("SELECT * FROM ai_messages WHERE id = ?", (cur.lastrowid,)).fetchone()
                    a_dict = dict(assistant_row)
                    a_dict["citations"] = json.loads(a_dict.pop("citations_json", "[]") or "[]")
                    self._send_json(201, {"assistant_message": a_dict, "mentor": get_mentor_status()})
                    return

                if method == "DELETE" and re.match(r"^/api/mentor/conversations/\d+$", path):
                    auth = self._require_auth(conn, check_csrf=True)
                    if not auth:
                        return
                    user, _ = auth
                    cid = int(path.rsplit("/", 1)[1])
                    conn.execute("DELETE FROM ai_conversations WHERE id = ? AND user_id = ?", (cid, user["id"]))
                    self._send_json(200, {"deleted": True})
                    return

                # 11. Content Accuracy Reporting
                if method == "POST" and path == "/api/reports":
                    auth = self._require_auth(conn, check_csrf=True)
                    if not auth:
                        return
                    user, _ = auth
                    data = self._read_json_body()
                    item_type = data.get("item_type")
                    item_id = int(data.get("item_id") or 0)
                    reason = str(data.get("reason", "")).strip()
                    if item_type not in ("lesson", "guide") or item_id <= 0 or not reason:
                        self._send_json(400, {"error": "Please provide report reason and valid item."})
                        return
                    title = str(data.get("item_title", "Content Item"))[:150]
                    details = str(data.get("details", ""))[:1000]
                    conn.execute(
                        """
                        INSERT INTO content_reports (user_id, item_type, item_id, item_title, reason, details, status, created_at)
                        VALUES (?, ?, ?, ?, ?, ?, 'open', ?)
                        """,
                        (user["id"], item_type, item_id, title, reason[:120], details, now_iso()),
                    )
                    self._send_json(201, {"message": "Thank you. Your accuracy report has been queued for editorial review."})
                    return

                # 12. Admin CMS Routes
                if path.startswith("/api/admin/"):
                    self._handle_admin_api(conn, method, path)
                    return

                self._send_json(404, {"error": "API route not found."})
        except ValueError as exc:
            self._send_json(400, {"error": str(exc)})
        except sqlite3.IntegrityError as exc:
            self._send_json(409, {"error": f"Database constraint error: {exc}"})
        except Exception as exc:
            self._active_conn = None
            self._send_json(500, {"error": f"Internal server error: {exc}"})
        finally:
            self._active_conn = None

    def _get_todays_insight(self, conn: sqlite3.Connection) -> Optional[Dict[str, Any]]:
        rows = conn.execute(
            "SELECT * FROM daily_insights WHERE is_active = 1 ORDER BY day_number ASC"
        ).fetchall()
        if not rows:
            return None
        day_index = (int(today_ist_str().replace("-", "")) % len(rows))
        chosen = dict(rows[day_index])
        lesson = conn.execute(
            "SELECT title, read_minutes, format FROM lessons WHERE slug = ? AND is_published = 1",
            (chosen["lesson_slug"],),
        ).fetchone()
        chosen["lesson_meta"] = dict(lesson) if lesson else None
        return chosen

    def _list_pillars_with_progress(self, conn: sqlite3.Connection, user_id: Optional[int]) -> List[Dict[str, Any]]:
        pillars = conn.execute(
            "SELECT * FROM pillars WHERE is_active = 1 ORDER BY sort_order, number"
        ).fetchall()
        counts = {
            r["pillar_id"]: r["cnt"]
            for r in conn.execute(
                "SELECT pillar_id, COUNT(*) AS cnt FROM lessons WHERE is_published = 1 GROUP BY pillar_id"
            ).fetchall()
        }
        completed_counts: Dict[int, int] = {}
        viewed_counts: Dict[int, int] = {}
        if user_id:
            for r in conn.execute(
                """
                SELECT l.pillar_id,
                       SUM(CASE WHEN p.status = 'completed' THEN 1 ELSE 0 END) AS comp_cnt,
                       COUNT(*) AS view_cnt
                FROM user_lesson_progress p
                JOIN lessons l ON l.id = p.lesson_id
                WHERE p.user_id = ? AND l.is_published = 1
                GROUP BY l.pillar_id
                """,
                (user_id,),
            ).fetchall():
                completed_counts[r["pillar_id"]] = int(r["comp_cnt"] or 0)
                viewed_counts[r["pillar_id"]] = int(r["view_cnt"] or 0)

        out = []
        for p in pillars:
            total = int(counts.get(p["id"], 0))
            comp = int(completed_counts.get(p["id"], 0))
            viewed = int(viewed_counts.get(p["id"], 0))
            out.append(
                {
                    "id": p["id"],
                    "slug": p["slug"],
                    "number": p["number"],
                    "title": p["title"],
                    "tagline": p["tagline"],
                    "description": p["description"],
                    "icon_name": p["icon_name"],
                    "subcategories": json.loads(p["subcategories_json"] or "[]"),
                    "total_lessons": total,
                    "completed_lessons": comp,
                    "explored_lessons": viewed,
                    "progress_percent": int(round((comp / total) * 100)) if total else 0,
                }
            )
        return out

    def _list_lessons(
        self,
        conn: sqlite3.Connection,
        pillar_id: Optional[int] = None,
        fmt: str = "",
        difficulty: str = "",
        user_id: Optional[int] = None,
    ) -> List[Dict[str, Any]]:
        sql = """
            SELECT l.id, l.slug, l.pillar_id, l.title, l.subtitle, l.format, l.difficulty,
                   l.read_minutes, l.summary, l.verified_date, l.updated_at, l.is_featured, l.view_count,
                   p.slug AS pillar_slug, p.number AS pillar_number, p.title AS pillar_title
            FROM lessons l
            JOIN pillars p ON p.id = l.pillar_id
            WHERE l.is_published = 1
        """
        params: List[Any] = []
        if pillar_id is not None:
            sql += " AND l.pillar_id = ?"
            params.append(pillar_id)
        if fmt:
            sql += " AND l.format = ?"
            params.append(fmt)
        if difficulty:
            sql += " AND l.difficulty = ?"
            params.append(difficulty)
        sql += " ORDER BY p.sort_order, l.id"

        rows = conn.execute(sql, params).fetchall()
        prog_map: Dict[int, str] = {}
        bm_set = set()
        if user_id:
            for pr in conn.execute(
                "SELECT lesson_id, status FROM user_lesson_progress WHERE user_id = ?", (user_id,)
            ).fetchall():
                prog_map[pr["lesson_id"]] = pr["status"]
            for bm in conn.execute(
                "SELECT item_id FROM bookmarks WHERE user_id = ? AND item_type = 'lesson'", (user_id,)
            ).fetchall():
                bm_set.add(bm["item_id"])

        out = []
        for r in rows:
            d = dict(r)
            d["user_status"] = prog_map.get(r["id"])
            d["bookmarked"] = r["id"] in bm_set
            out.append(d)
        return out

    def _list_user_bookmarks(self, conn: sqlite3.Connection, user_id: int) -> List[Dict[str, Any]]:
        rows = conn.execute(
            "SELECT * FROM bookmarks WHERE user_id = ? ORDER BY id DESC", (user_id,)
        ).fetchall()
        out = []
        for r in rows:
            if r["item_type"] == "lesson":
                item = conn.execute(
                    """
                    SELECT l.id, l.slug, l.title, l.subtitle, l.format, l.read_minutes, p.title AS pillar_title
                    FROM lessons l JOIN pillars p ON p.id = l.pillar_id
                    WHERE l.id = ? AND l.is_published = 1
                    """,
                    (r["item_id"],),
                ).fetchone()
                if item:
                    out.append({"item_type": "lesson", "created_at": r["created_at"], **dict(item)})
            elif r["item_type"] == "guide":
                item = conn.execute(
                    "SELECT id, slug, title, subtitle, category_tag FROM situation_guides WHERE id = ? AND is_published = 1",
                    (r["item_id"],),
                ).fetchone()
                if item:
                    out.append({"item_type": "guide", "created_at": r["created_at"], **dict(item)})
        return out

    def _build_dashboard_payload(self, conn: sqlite3.Connection, user: sqlite3.Row) -> Dict[str, Any]:
        profile = conn.execute("SELECT * FROM user_profiles WHERE user_id = ?", (user["id"],)).fetchone()
        focus_areas = json.loads(profile["focus_areas_json"] or "[]") if profile else []
        life_stage = profile["life_stage"] if profile else ""
        learning_style = profile["learning_style"] if profile else "balanced"

        pillars = self._list_pillars_with_progress(conn, user["id"])
        total_lessons = sum(p["total_lessons"] for p in pillars)
        completed_lessons = sum(p["completed_lessons"] for p in pillars)
        explored_pillars = sum(1 for p in pillars if p["explored_lessons"] > 0)

        # Personalized lesson recommendations
        rec_sql = """
            SELECT l.id, l.slug, l.title, l.subtitle, l.format, l.difficulty, l.read_minutes,
                   l.summary, p.slug AS pillar_slug, p.number AS pillar_number, p.title AS pillar_title
            FROM lessons l
            JOIN pillars p ON p.id = l.pillar_id
            WHERE l.is_published = 1
              AND l.id NOT IN (SELECT lesson_id FROM user_lesson_progress WHERE user_id = ? AND status = 'completed')
        """
        all_candidates = [dict(r) for r in conn.execute(rec_sql, (user["id"],)).fetchall()]
        style_map = {
            "quick": "quick_knowledge",
            "deep": "deep_learning",
            "practical": "practical_guide",
        }
        preferred_fmt = style_map.get(learning_style, "")

        def score_candidate(c: Dict[str, Any]) -> int:
            s = 0
            if c["pillar_slug"] in focus_areas:
                s += 10
            if preferred_fmt and c["format"] == preferred_fmt:
                s += 4
            if "18" in life_stage and c["pillar_slug"] in ("government-indian-systems", "financial-intelligence", "personal-identity"):
                s += 5
            if "College" in life_stage and c["pillar_slug"] in ("education-college-life", "communication-social-intelligence", "financial-intelligence"):
                s += 5
            if "Job" in life_stage and c["pillar_slug"] in ("career-professional-life", "financial-intelligence", "daily-life-independent-living"):
                s += 5
            if "Independently" in life_stage and c["pillar_slug"] in ("daily-life-independent-living", "financial-intelligence", "safety-rights-protection"):
                s += 5
            return s

        recommended = sorted(all_candidates, key=score_candidate, reverse=True)[:6]

        recent = [
            dict(r)
            for r in conn.execute(
                """
                SELECT l.slug, l.title, l.format, l.read_minutes, p.title AS pillar_title,
                       ulp.status, ulp.last_viewed_at
                FROM user_lesson_progress ulp
                JOIN lessons l ON l.id = ulp.lesson_id
                JOIN pillars p ON p.id = l.pillar_id
                WHERE ulp.user_id = ? AND l.is_published = 1
                ORDER BY ulp.last_viewed_at DESC
                LIMIT 5
                """,
                (user["id"],),
            ).fetchall()
        ]

        goals = [
            dict(r)
            for r in conn.execute(
                "SELECT * FROM personal_goals WHERE user_id = ? ORDER BY is_completed ASC, id DESC LIMIT 8",
                (user["id"],),
            ).fetchall()
        ]

        paths = []
        for lp in conn.execute("SELECT * FROM learning_paths WHERE is_published = 1 ORDER BY id").fetchall():
            slugs = json.loads(lp["lesson_slugs_json"] or "[]")
            comp_in_path = 0
            if slugs:
                placeholders = ",".join("?" for _ in slugs)
                comp_in_path = conn.execute(
                    f"""
                    SELECT COUNT(*) FROM user_lesson_progress ulp
                    JOIN lessons l ON l.id = ulp.lesson_id
                    WHERE ulp.user_id = ? AND ulp.status = 'completed' AND l.slug IN ({placeholders})
                    """,
                    [user["id"], *slugs],
                ).fetchone()[0]
            paths.append(
                {
                    "slug": lp["slug"],
                    "title": lp["title"],
                    "description": lp["description"],
                    "target_life_stage": lp["target_life_stage"],
                    "lesson_slugs": slugs,
                    "completed_count": comp_in_path,
                    "total_count": len(slugs),
                }
            )

        return {
            "daily_insight": self._get_todays_insight(conn),
            "summary": {
                "streak_days": int(user["streak_days"] or 0),
                "completed_lessons": completed_lessons,
                "total_lessons": total_lessons,
                "explored_pillars": explored_pillars,
                "total_pillars": len(pillars),
                "saved_count": conn.execute("SELECT COUNT(*) FROM bookmarks WHERE user_id = ?", (user["id"],)).fetchone()[0],
            },
            "pillars": pillars,
            "recommended_lessons": recommended,
            "recently_viewed": recent,
            "bookmarks": self._list_user_bookmarks(conn, user["id"])[:6],
            "goals": goals,
            "learning_paths": paths,
        }

    def _handle_admin_api(self, conn: sqlite3.Connection, method: str, path: str) -> None:
        is_mutation = method in ("POST", "PUT", "PATCH", "DELETE")
        auth = self._require_admin(conn, check_csrf=is_mutation)
        if not auth:
            return

        if method == "GET" and path == "/api/admin/overview":
            stats = {
                "users_count": conn.execute("SELECT COUNT(*) FROM users").fetchone()[0],
                "pillars_count": conn.execute("SELECT COUNT(*) FROM pillars WHERE is_active = 1").fetchone()[0],
                "published_lessons": conn.execute("SELECT COUNT(*) FROM lessons WHERE is_published = 1").fetchone()[0],
                "draft_lessons": conn.execute("SELECT COUNT(*) FROM lessons WHERE is_published = 0").fetchone()[0],
                "guides_count": conn.execute("SELECT COUNT(*) FROM situation_guides WHERE is_published = 1").fetchone()[0],
                "completions_count": conn.execute("SELECT COUNT(*) FROM user_lesson_progress WHERE status = 'completed'").fetchone()[0],
                "bookmarks_count": conn.execute("SELECT COUNT(*) FROM bookmarks").fetchone()[0],
                "open_reports_count": conn.execute("SELECT COUNT(*) FROM content_reports WHERE status = 'open'").fetchone()[0],
                "mentor_messages_count": conn.execute("SELECT COUNT(*) FROM ai_messages").fetchone()[0],
            }
            top_lessons = [
                dict(r)
                for r in conn.execute(
                    """
                    SELECT l.id, l.slug, l.title, l.view_count, p.title AS pillar_title
                    FROM lessons l JOIN pillars p ON p.id = l.pillar_id
                    ORDER BY l.view_count DESC, l.id ASC LIMIT 8
                    """
                ).fetchall()
            ]
            self._send_json(
                200,
                {
                    "stats": stats,
                    "top_lessons": top_lessons,
                    "mentor": get_mentor_status(),
                    "billing": get_billing_capabilities(),
                },
            )
            return

        # Pillars CRUD
        if method == "GET" and path == "/api/admin/pillars":
            rows = conn.execute("SELECT * FROM pillars ORDER BY sort_order, number").fetchall()
            out = []
            for r in rows:
                d = dict(r)
                d["subcategories"] = json.loads(d.pop("subcategories_json", "[]") or "[]")
                out.append(d)
            self._send_json(200, {"pillars": out})
            return

        if method == "POST" and path == "/api/admin/pillars":
            data = self._read_json_body()
            title = str(data.get("title", "")).strip()
            if not title:
                self._send_json(400, {"error": "Pillar title is required."})
                return
            slug = _slugify(data.get("slug") or title)
            number = str(data.get("number") or "18").strip()
            cur = conn.execute(
                """
                INSERT INTO pillars (slug, number, title, tagline, description, icon_name, subcategories_json, sort_order, is_active)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)
                """,
                (
                    slug,
                    number,
                    title,
                    str(data.get("tagline", "")).strip(),
                    str(data.get("description", "")).strip(),
                    str(data.get("icon_name", "compass")).strip(),
                    json.dumps(data.get("subcategories", [])),
                    int(data.get("sort_order", 18)),
                ),
            )
            row = conn.execute("SELECT * FROM pillars WHERE id = ?", (cur.lastrowid,)).fetchone()
            self._send_json(201, {"pillar": dict(row)})
            return

        if method == "PUT" and re.match(r"^/api/admin/pillars/\d+$", path):
            pid = int(path.rsplit("/", 1)[1])
            existing = conn.execute("SELECT * FROM pillars WHERE id = ?", (pid,)).fetchone()
            if not existing:
                self._send_json(404, {"error": "Pillar not found."})
                return
            data = self._read_json_body()
            conn.execute(
                """
                UPDATE pillars
                SET title = ?, tagline = ?, description = ?, is_active = ?
                WHERE id = ?
                """,
                (
                    str(data.get("title", existing["title"])).strip(),
                    str(data.get("tagline", existing["tagline"])).strip(),
                    str(data.get("description", existing["description"])).strip(),
                    1 if data.get("is_active", bool(existing["is_active"])) else 0,
                    pid,
                ),
            )
            row = conn.execute("SELECT * FROM pillars WHERE id = ?", (pid,)).fetchone()
            self._send_json(200, {"pillar": dict(row)})
            return

        # Lessons CRUD
        if method == "GET" and path == "/api/admin/lessons":
            rows = conn.execute(
                """
                SELECT l.*, p.title AS pillar_title, p.number AS pillar_number
                FROM lessons l JOIN pillars p ON p.id = l.pillar_id
                ORDER BY l.id DESC
                """
            ).fetchall()
            self._send_json(200, {"lessons": [_parse_lesson_row(r) for r in rows]})
            return

        if method == "POST" and path == "/api/admin/lessons":
            data = self._read_json_body()
            title = str(data.get("title", "")).strip()
            pillar_id = int(data.get("pillar_id") or 0)
            if not title or pillar_id <= 0:
                self._send_json(400, {"error": "Title and pillar are required."})
                return
            slug = _slugify(data.get("slug") or title)
            if conn.execute("SELECT id FROM lessons WHERE slug = ?", (slug,)).fetchone():
                slug = f"{slug}-{int(today_ist_str().replace('-', ''))}"
            now = now_iso()
            today = today_ist_str()
            cur = conn.execute(
                """
                INSERT INTO lessons (
                    slug, pillar_id, title, subtitle, format, difficulty, read_minutes,
                    summary, explanation, why_it_matters, indian_example,
                    key_points_json, common_mistakes_json, practical_application,
                    procedure_steps_json, book_meta_json, quiz_questions_json,
                    references_json, related_slugs_json, tags_json,
                    author_name, verified_date, updated_at, is_published, is_featured
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    slug,
                    pillar_id,
                    title,
                    str(data.get("subtitle", "")).strip(),
                    data.get("format", "quick_knowledge")
                    if data.get("format") in ("quick_knowledge", "deep_learning", "practical_guide")
                    else "quick_knowledge",
                    data.get("difficulty", "Beginner")
                    if data.get("difficulty") in ("Beginner", "Intermediate", "Applied")
                    else "Beginner",
                    max(1, int(data.get("read_minutes", 4))),
                    str(data.get("summary", "")).strip() or title,
                    str(data.get("explanation", "")).strip() or str(data.get("summary", title)),
                    str(data.get("why_it_matters", "")).strip(),
                    str(data.get("indian_example", "")).strip(),
                    json.dumps(data.get("key_points", [])),
                    json.dumps(data.get("common_mistakes", [])),
                    str(data.get("practical_application", "")).strip(),
                    json.dumps(data.get("procedure_steps", {})),
                    json.dumps(data.get("book_meta", {})),
                    json.dumps(data.get("quiz_questions", [])),
                    json.dumps(data.get("references", [])),
                    json.dumps(data.get("related_slugs", [])),
                    json.dumps(data.get("tags", [])),
                    str(data.get("author_name", "LIFEWISE INDIA Editorial Desk")).strip(),
                    str(data.get("verified_date", today)).strip(),
                    now,
                    1 if data.get("is_published", True) else 0,
                    1 if data.get("is_featured", False) else 0,
                ),
            )
            rebuild_search_index(conn)
            row = conn.execute(
                "SELECT l.*, p.title AS pillar_title, p.number AS pillar_number FROM lessons l JOIN pillars p ON p.id = l.pillar_id WHERE l.id = ?",
                (cur.lastrowid,),
            ).fetchone()
            self._send_json(201, {"lesson": _parse_lesson_row(row)})
            return

        if method == "PUT" and re.match(r"^/api/admin/lessons/\d+$", path):
            lid = int(path.rsplit("/", 1)[1])
            existing = conn.execute("SELECT * FROM lessons WHERE id = ?", (lid,)).fetchone()
            if not existing:
                self._send_json(404, {"error": "Lesson not found."})
                return
            data = self._read_json_body()
            fmt = data.get("format", existing["format"])
            if fmt not in ("quick_knowledge", "deep_learning", "practical_guide"):
                fmt = existing["format"]
            diff = data.get("difficulty", existing["difficulty"])
            if diff not in ("Beginner", "Intermediate", "Applied"):
                diff = existing["difficulty"]
            conn.execute(
                """
                UPDATE lessons
                SET pillar_id = ?, title = ?, subtitle = ?, format = ?, difficulty = ?, read_minutes = ?,
                    summary = ?, explanation = ?, why_it_matters = ?, indian_example = ?,
                    key_points_json = ?, common_mistakes_json = ?, practical_application = ?,
                    references_json = ?, author_name = ?, verified_date = ?, updated_at = ?,
                    is_published = ?, is_featured = ?
                WHERE id = ?
                """,
                (
                    int(data.get("pillar_id", existing["pillar_id"])),
                    str(data.get("title", existing["title"])).strip(),
                    str(data.get("subtitle", existing["subtitle"])).strip(),
                    fmt,
                    diff,
                    max(1, int(data.get("read_minutes", existing["read_minutes"]))),
                    str(data.get("summary", existing["summary"])).strip(),
                    str(data.get("explanation", existing["explanation"])).strip(),
                    str(data.get("why_it_matters", existing["why_it_matters"])).strip(),
                    str(data.get("indian_example", existing["indian_example"])).strip(),
                    json.dumps(data["key_points"]) if "key_points" in data else existing["key_points_json"],
                    json.dumps(data["common_mistakes"]) if "common_mistakes" in data else existing["common_mistakes_json"],
                    str(data.get("practical_application", existing["practical_application"])).strip(),
                    json.dumps(data["references"]) if "references" in data else existing["references_json"],
                    str(data.get("author_name", existing["author_name"])).strip(),
                    str(data.get("verified_date", today_ist_str())).strip(),
                    now_iso(),
                    1 if data.get("is_published", bool(existing["is_published"])) else 0,
                    1 if data.get("is_featured", bool(existing["is_featured"])) else 0,
                    lid,
                ),
            )
            rebuild_search_index(conn)
            row = conn.execute(
                "SELECT l.*, p.title AS pillar_title, p.number AS pillar_number FROM lessons l JOIN pillars p ON p.id = l.pillar_id WHERE l.id = ?",
                (lid,),
            ).fetchone()
            self._send_json(200, {"lesson": _parse_lesson_row(row)})
            return

        if method == "DELETE" and re.match(r"^/api/admin/lessons/\d+$", path):
            lid = int(path.rsplit("/", 1)[1])
            conn.execute("DELETE FROM lessons WHERE id = ?", (lid,))
            rebuild_search_index(conn)
            self._send_json(200, {"deleted": True})
            return

        # Daily Insights CRUD
        if method == "GET" and path == "/api/admin/daily-insights":
            rows = conn.execute("SELECT * FROM daily_insights ORDER BY day_number ASC").fetchall()
            self._send_json(200, {"daily_insights": [dict(r) for r in rows]})
            return

        if method == "POST" and path == "/api/admin/daily-insights":
            data = self._read_json_body()
            title = str(data.get("title", "")).strip()
            if not title:
                self._send_json(400, {"error": "Title is required."})
                return
            next_day = conn.execute("SELECT COALESCE(MAX(day_number), 0) + 1 FROM daily_insights").fetchone()[0]
            cur = conn.execute(
                """
                INSERT INTO daily_insights (day_number, title, concept_summary, why_today, quick_takeaway, lesson_slug, is_active, created_at)
                VALUES (?, ?, ?, ?, ?, ?, 1, ?)
                """,
                (
                    int(data.get("day_number") or next_day),
                    title,
                    str(data.get("concept_summary", "")).strip(),
                    str(data.get("why_today", "")).strip(),
                    str(data.get("quick_takeaway", "")).strip(),
                    str(data.get("lesson_slug", "")).strip(),
                    now_iso(),
                ),
            )
            row = conn.execute("SELECT * FROM daily_insights WHERE id = ?", (cur.lastrowid,)).fetchone()
            self._send_json(201, {"daily_insight": dict(row)})
            return

        if method == "DELETE" and re.match(r"^/api/admin/daily-insights/\d+$", path):
            did = int(path.rsplit("/", 1)[1])
            conn.execute("DELETE FROM daily_insights WHERE id = ?", (did,))
            self._send_json(200, {"deleted": True})
            return

        # Reports review
        if method == "GET" and path == "/api/admin/reports":
            rows = conn.execute(
                """
                SELECT r.*, u.email AS reporter_email
                FROM content_reports r
                LEFT JOIN users u ON u.id = r.user_id
                ORDER BY CASE WHEN r.status = 'open' THEN 0 ELSE 1 END, r.id DESC
                """
            ).fetchall()
            self._send_json(200, {"reports": [dict(r) for r in rows]})
            return

        if method == "PATCH" and re.match(r"^/api/admin/reports/\d+$", path):
            rid = int(path.rsplit("/", 1)[1])
            data = self._read_json_body()
            status = data.get("status", "resolved")
            if status not in ("open", "resolved", "dismissed"):
                status = "resolved"
            conn.execute(
                "UPDATE content_reports SET status = ?, admin_note = ?, resolved_at = ? WHERE id = ?",
                (status, str(data.get("admin_note", ""))[:400], now_iso() if status != "open" else None, rid),
            )
            row = conn.execute("SELECT * FROM content_reports WHERE id = ?", (rid,)).fetchone()
            self._send_json(200, {"report": dict(row)})
            return

        # Users management
        if method == "GET" and path == "/api/admin/users":
            rows = conn.execute(
                "SELECT id, email, full_name, role, onboarding_completed, streak_days, is_active, last_active_date, created_at FROM users ORDER BY id DESC"
            ).fetchall()
            self._send_json(200, {"users": [dict(r) for r in rows]})
            return

        if method == "PATCH" and re.match(r"^/api/admin/users/\d+$", path):
            uid = int(path.rsplit("/", 1)[1])
            data = self._read_json_body()
            existing = conn.execute("SELECT * FROM users WHERE id = ?", (uid,)).fetchone()
            if not existing:
                self._send_json(404, {"error": "User not found."})
                return
            role = data.get("role", existing["role"])
            if role not in ("learner", "admin"):
                role = existing["role"]
            active = 1 if data.get("is_active", bool(existing["is_active"])) else 0
            conn.execute("UPDATE users SET role = ?, is_active = ? WHERE id = ?", (role, active, uid))
            row = conn.execute(
                "SELECT id, email, full_name, role, onboarding_completed, streak_days, is_active, last_active_date, created_at FROM users WHERE id = ?",
                (uid,),
            ).fetchone()
            self._send_json(200, {"user": dict(row)})
            return

        # Learning Paths
        if method == "GET" and path == "/api/admin/learning-paths":
            rows = conn.execute("SELECT * FROM learning_paths ORDER BY id ASC").fetchall()
            out = []
            for r in rows:
                d = dict(r)
                d["lesson_slugs"] = json.loads(d.pop("lesson_slugs_json", "[]") or "[]")
                out.append(d)
            self._send_json(200, {"learning_paths": out})
            return

        if method == "POST" and path == "/api/admin/learning-paths":
            data = self._read_json_body()
            title = str(data.get("title", "")).strip()
            if not title:
                self._send_json(400, {"error": "Learning path title required."})
                return
            cur = conn.execute(
                "INSERT INTO learning_paths (slug, title, description, target_life_stage, lesson_slugs_json, is_published) VALUES (?, ?, ?, ?, ?, 1)",
                (
                    _slugify(data.get("slug") or title),
                    title,
                    str(data.get("description", "")).strip(),
                    str(data.get("target_life_stage", "")).strip(),
                    json.dumps(data.get("lesson_slugs", [])),
                ),
            )
            row = conn.execute("SELECT * FROM learning_paths WHERE id = ?", (cur.lastrowid,)).fetchone()
            self._send_json(201, {"learning_path": dict(row)})
            return

        self._send_json(404, {"error": "Admin endpoint not found."})


def create_server(host: str = HOST, port: int = PORT) -> ThreadingHTTPServer:
    init_db()
    return ThreadingHTTPServer((host, port), LifewiseHandler)


def main() -> None:
    server = create_server()
    print(f"LIFEWISE INDIA running at http://{HOST}:{PORT}", flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nShutting down LIFEWISE INDIA server...")
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
