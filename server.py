"""LIFEWISE Unified Portal Server

Serves:
  - /           -> Unified Landing Website, Install Center, & Subscription Hub
  - /app/       -> LIFEWISE INDIA Life Education App (mounted with /app/api/*)
  - /game/      -> LIFE — THE REAL WORLD 3D Simulation (mounted with /game/api/*)
  - /robots.txt & /sitemap.xml -> Google Search SEO endpoints
"""

import importlib.util
import json
import mimetypes
import os
import re
import sys
from http.server import ThreadingHTTPServer
from pathlib import Path
from typing import Any, Dict
from urllib.parse import parse_qs, unquote, urlparse

PORTAL_DIR = Path(__file__).resolve().parent
DATA_DIR = PORTAL_DIR / "data"
DATA_DIR.mkdir(parents=True, exist_ok=True)
PORTAL_PUBLIC = PORTAL_DIR / "public"
APP_DIR = PORTAL_DIR / "subapps" / "app"
APP_PUBLIC = APP_DIR / "public"
GAME_DIR = PORTAL_DIR / "subapps" / "game"
GAME_PUBLIC = GAME_DIR / "public"
ARCADE_DIR = PORTAL_DIR / "subapps" / "arcade"
ARCADE_PUBLIC = ARCADE_DIR / "public"

DEFAULT_DB = str(DATA_DIR / "portal.db")
os.environ.setdefault("LIFEWISE_DB_PATH", DEFAULT_DB)
os.environ.setdefault("LIFE_GAME_DB_PATH", DEFAULT_DB)

# Make portal_backend and subapps/app/backend importable cleanly
sys.path.insert(0, str(PORTAL_DIR))
sys.path.insert(1, str(APP_DIR))

from backend.auth import check_rate_limit, create_session_token, hash_password, validate_email, validate_password_strength, verify_password  # noqa: E402
from backend.config import HOST  # noqa: E402
from backend.db import db_session, init_db as init_app_db, now_iso, today_ist_str, touch_user_streak  # noqa: E402

# Load subapps/app/server.py cleanly under distinct module name
_app_srv_spec = importlib.util.spec_from_file_location("lifewise_app_server", str(APP_DIR / "server.py"))
_app_srv_mod = importlib.util.module_from_spec(_app_srv_spec)
_app_srv_spec.loader.exec_module(_app_srv_mod)
LifewiseHandler = _app_srv_mod.LifewiseHandler

# Load subapps/game/backend/db.py cleanly without colliding with 'backend'
_game_db_spec = importlib.util.spec_from_file_location("lifewise_game_db", str(GAME_DIR / "backend" / "db.py"))
game_db = importlib.util.module_from_spec(_game_db_spec)
_game_db_spec.loader.exec_module(game_db)

# Load subapps/arcade/server/ws_hub.py for BlockCity 3D Multiplayer Arcade
_arcade_hub_spec = importlib.util.spec_from_file_location("lifewise_arcade_hub", str(ARCADE_DIR / "server" / "ws_hub.py"))
arcade_hub_mod = importlib.util.module_from_spec(_arcade_hub_spec)
_arcade_hub_spec.loader.exec_module(arcade_hub_mod)
ARCADE_HUB = arcade_hub_mod.ArcadeHub()

from portal_backend.db import (  # noqa: E402
    PLANS,
    cancel_membership,
    get_portal_settings,
    get_revenue_summary,
    get_user_membership,
    init_portal_tables,
    update_portal_settings,
)
from portal_backend.subscriptions import (  # noqa: E402
    complete_test_order,
    create_checkout_order,
    get_payment_gateway_status,
    process_live_webhook,
)

mimetypes.add_type("application/manifest+json", ".webmanifest")
mimetypes.add_type("application/javascript; charset=utf-8", ".js")
mimetypes.add_type("text/css; charset=utf-8", ".css")

SLOT_RE = re.compile(r"^[a-zA-Z0-9_-]{1,40}$")
PORT = int(os.environ.get("PORT", "8000"))


def init_portal_db() -> None:
    init_app_db()
    game_db.init_db()
    with db_session() as conn:
        init_portal_tables(conn)
        # Allow environment overrides for external download links if provided
        env_updates = {}
        if os.environ.get("ANDROID_APK_URL"):
            env_updates["android_apk_url"] = os.environ["ANDROID_APK_URL"]
        if os.environ.get("DESKTOP_ZIP_URL"):
            env_updates["desktop_zip_url"] = os.environ["DESKTOP_ZIP_URL"]
        if os.environ.get("SITE_BASE_URL"):
            env_updates["site_base_url"] = os.environ["SITE_BASE_URL"]
        if env_updates:
            update_portal_settings(conn, env_updates)


class PortalHandler(LifewiseHandler):
    def do_GET(self) -> None:
        parsed = urlparse(self.path)
        path = parsed.path
        qs = parse_qs(parsed.query)

        if path == "/app":
            self._redirect("/app/")
            return
        if path == "/game":
            self._redirect("/game/")
            return
        if path == "/arcade":
            self._redirect("/arcade/")
            return

        if path == "/arcade/ws" and self.headers.get("Upgrade", "").lower() == "websocket":
            ws_key = self.headers.get("Sec-WebSocket-Key", "").strip()
            if not ws_key:
                self._send_json(400, {"error": "Missing Sec-WebSocket-Key"})
                return
            accept = ARCADE_HUB.compute_accept_key(ws_key)
            handshake = (
                "HTTP/1.1 101 Switching Protocols\r\n"
                "Upgrade: websocket\r\n"
                "Connection: Upgrade\r\n"
                f"Sec-WebSocket-Accept: {accept}\r\n"
                "\r\n"
            ).encode("ascii")
            self.wfile.write(handshake)
            self.wfile.flush()
            self.close_connection = True
            ARCADE_HUB.serve_ws(self.rfile, self.connection)
            return

        if path == "/arcade/api/servers":
            self._send_arcade_json(200, ARCADE_HUB.get_directory())
            return
        if path == "/arcade/api/app-version":
            self._send_arcade_json(200, ARCADE_HUB.get_version_info())
            return
        if path == "/arcade/download":
            self._send_arcade_bytes(
                200,
                ARCADE_HUB.render_download_html().encode("utf-8"),
                "text/html; charset=utf-8",
            )
            return
        if path == "/arcade/download/blockcity.apk":
            apk_path = arcade_hub_mod.APK_PATH
            if apk_path.is_file():
                self._send_arcade_bytes(
                    200,
                    apk_path.read_bytes(),
                    "application/vnd.android.package-archive",
                    [("Content-Disposition", 'attachment; filename="blockcity-arcade.apk"')],
                )
            else:
                self._send_arcade_json(
                    404,
                    {
                        "error": "APK not compiled yet",
                        "hint": "Build with blockcity-arcade/scripts/build_apk.sh and place at subapps/arcade/downloads/blockcity.apk",
                    },
                )
            return

        if path == "/robots.txt":
            self._serve_robots()
            return
        if path == "/sitemap.xml":
            self._serve_sitemap()
            return

        if path.startswith("/api/portal/"):
            self._handle_portal_api("GET", path, qs)
            return
        if path.startswith("/api/billing/webhook/"):
            self._send_json(405, {"error": "Use POST for webhooks."})
            return

        if path.startswith("/app/api/"):
            self._handle_api("GET", path[4:], qs)
            return
        if path.startswith("/game/api/"):
            self._handle_game_api("GET", path[5:])
            return

        if path.startswith("/app/"):
            self._serve_dir(APP_PUBLIC, path[5:], spa_fallback=True)
            return
        if path.startswith("/game/"):
            self._serve_dir(GAME_PUBLIC, path[6:], spa_fallback=True)
            return
        if path.startswith("/arcade/"):
            self._serve_dir(ARCADE_PUBLIC, path[8:], spa_fallback=True)
            return

        self._serve_dir(PORTAL_PUBLIC, path.lstrip("/"), spa_fallback=True)

    def do_OPTIONS(self) -> None:
        self.send_response(204)
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        self.send_header("Content-Length", "0")
        self.end_headers()

    def _send_arcade_json(self, status: int, payload: Any) -> None:
        body = json.dumps(payload, separators=(",", ":")).encode("utf-8")
        self._send_arcade_bytes(status, body, "application/json; charset=utf-8")

    def _send_arcade_bytes(
        self,
        status: int,
        body: bytes,
        ctype: str,
        extra_headers: Any = None,
    ) -> None:
        self.send_response(status)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Cache-Control", "no-cache")
        if extra_headers:
            for k, v in extra_headers:
                self.send_header(k, v)
        self.end_headers()
        if self.command != "HEAD":
            self.wfile.write(body)

    def do_POST(self) -> None:
        parsed = urlparse(self.path)
        path = parsed.path
        qs = parse_qs(parsed.query)
        if path.startswith("/api/portal/") or path.startswith("/api/billing/webhook/"):
            self._handle_portal_api("POST", path, qs)
            return
        if path.startswith("/app/api/"):
            self._handle_api("POST", path[4:], qs)
            return
        if path.startswith("/game/api/"):
            self._handle_game_api("POST", path[5:])
            return
        self._send_json(404, {"error": "Endpoint not found."})

    def do_PUT(self) -> None:
        parsed = urlparse(self.path)
        path = parsed.path
        qs = parse_qs(parsed.query)
        if path.startswith("/api/portal/"):
            self._handle_portal_api("PUT", path, qs)
            return
        if path.startswith("/app/api/"):
            self._handle_api("PUT", path[4:], qs)
            return
        if path.startswith("/game/api/"):
            self._handle_game_api("PUT", path[5:])
            return
        self._send_json(404, {"error": "Endpoint not found."})

    def do_PATCH(self) -> None:
        parsed = urlparse(self.path)
        path = parsed.path
        qs = parse_qs(parsed.query)
        if path.startswith("/api/portal/"):
            self._handle_portal_api("PATCH", path, qs)
            return
        if path.startswith("/app/api/"):
            self._handle_api("PATCH", path[4:], qs)
            return
        self._send_json(404, {"error": "Endpoint not found."})

    def do_DELETE(self) -> None:
        parsed = urlparse(self.path)
        path = parsed.path
        qs = parse_qs(parsed.query)
        if path.startswith("/api/portal/"):
            self._handle_portal_api("DELETE", path, qs)
            return
        if path.startswith("/app/api/"):
            self._handle_api("DELETE", path[4:], qs)
            return
        if path.startswith("/game/api/"):
            self._handle_game_api("DELETE", path[5:])
            return
        self._send_json(404, {"error": "Endpoint not found."})

    def _redirect(self, loc: str) -> None:
        self.send_response(302)
        self.send_header("Location", loc)
        self.send_header("Content-Length", "0")
        self.end_headers()

    def _serve_dir(self, base_dir: Path, rel: str, spa_fallback: bool = True) -> None:
        rel_clean = unquote(rel).lstrip("/")
        if not rel_clean:
            rel_clean = "index.html"
        target = (base_dir / rel_clean).resolve()
        root = base_dir.resolve()
        if not str(target).startswith(str(root)):
            self._send_json(403, {"error": "Forbidden"})
            return
        if not target.is_file():
            if spa_fallback and "." not in Path(rel_clean).name:
                target = base_dir / "index.html"
            else:
                self._send_json(404, {"error": "Asset not found."})
                return

        mime, _ = mimetypes.guess_type(str(target))
        data = target.read_bytes()
        self.send_response(200)
        self._send_security_headers()
        self.send_header("Content-Type", mime or "application/octet-stream")
        self.send_header("Cache-Control", "no-cache" if target.name in ("sw.js", "index.html") else "public, max-age=3600")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        if self.command != "HEAD":
            self.wfile.write(data)

    def _serve_robots(self) -> None:
        with db_session() as conn:
            base = get_portal_settings(conn).get("site_base_url", "http://127.0.0.1:8000").rstrip("/")
        body = (
            "User-agent: *\n"
            "Allow: /\n"
            "Disallow: /api/\n"
            "Disallow: /app/api/\n"
            "Disallow: /game/api/\n"
            f"Sitemap: {base}/sitemap.xml\n"
        ).encode("utf-8")
        self.send_response(200)
        self._send_security_headers()
        self.send_header("Content-Type", "text/plain; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        if self.command != "HEAD":
            self.wfile.write(body)

    def _serve_sitemap(self) -> None:
        with db_session() as conn:
            base = get_portal_settings(conn).get("site_base_url", "http://127.0.0.1:8000").rstrip("/")
        urls = [f"{base}/", f"{base}/app/", f"{base}/game/", f"{base}/arcade/"]
        items = "".join(f"<url><loc>{u}</loc><changefreq>weekly</changefreq></url>" for u in urls)
        xml = f'<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">{items}</urlset>'.encode("utf-8")
        self.send_response(200)
        self._send_security_headers()
        self.send_header("Content-Type", "application/xml; charset=utf-8")
        self.send_header("Content-Length", str(len(xml)))
        self.end_headers()
        if self.command != "HEAD":
            self.wfile.write(xml)

    def _handle_game_api(self, method: str, path: str) -> None:
        self._active_conn = None
        try:
            with db_session() as conn:
                self._active_conn = conn
                user, _ = self._get_session_auth(conn)
                uid_prefix = f"u{user['id']}_" if user else ""

                if method == "GET" and path == "/api/health":
                    self._send_json(200, {"status": "ok", "game": "LIFE — THE REAL WORLD"})
                    return

                if method == "GET" and path == "/api/saves":
                    all_saves = game_db.list_saves(conn)
                    if user:
                        scoped = [s for s in all_saves if s["slot_key"].startswith(uid_prefix) or not s["slot_key"].startswith("u")]
                    else:
                        scoped = [s for s in all_saves if not s["slot_key"].startswith("u")]
                    self._send_json(200, {"saves": scoped})
                    return

                if path.startswith("/api/saves/"):
                    raw_key = path.split("/api/saves/", 1)[1].strip("/")
                    if not SLOT_RE.match(raw_key):
                        self._send_json(400, {"error": "Invalid save slot key."})
                        return
                    slot_key = f"{uid_prefix}{raw_key}" if (user and not raw_key.startswith(uid_prefix)) else raw_key

                    if method == "GET":
                        saved = game_db.load_save(conn, slot_key) or game_db.load_save(conn, raw_key)
                        if not saved:
                            self._send_json(404, {"error": "Save slot not found."})
                            return
                        self._send_json(200, {"save": saved})
                        return

                    if method == "PUT":
                        data = self._read_json_body()
                        meta = game_db.upsert_save(conn, slot_key, data)
                        self._send_json(200, {"save": meta})
                        return

                    if method == "DELETE":
                        deleted = game_db.delete_save(conn, slot_key)
                        self._send_json(200, {"deleted": deleted})
                        return

                self._send_json(404, {"error": "Game API route not found."})
        except ValueError as exc:
            self._send_json(400, {"error": str(exc)})
        except Exception as exc:
            self._active_conn = None
            self._send_json(500, {"error": f"Game server error: {exc}"})
        finally:
            self._active_conn = None

    def _handle_portal_api(self, method: str, path: str, qs: Dict[str, Any]) -> None:
        self._active_conn = None
        try:
            with db_session() as conn:
                self._active_conn = conn

                # Signed Payment Webhook (Razorpay / Stripe)
                if method == "POST" and path.startswith("/api/billing/webhook/"):
                    provider = path.split("/api/billing/webhook/", 1)[1].strip("/")
                    raw = self._read_raw_body()
                    hdrs = {k.lower(): v for k, v in self.headers.items()}
                    status, res = process_live_webhook(conn, provider, raw, hdrs)
                    self._send_json(status, res)
                    return

                if method == "GET" and path == "/api/portal/overview":
                    settings = get_portal_settings(conn)
                    gw = get_payment_gateway_status()
                    stats = {
                        "pillars": conn.execute("SELECT COUNT(*) FROM pillars WHERE is_active = 1").fetchone()[0],
                        "lessons": conn.execute("SELECT COUNT(*) FROM lessons WHERE is_published = 1").fetchone()[0],
                        "guides": conn.execute("SELECT COUNT(*) FROM situation_guides WHERE is_published = 1").fetchone()[0],
                    }
                    self._send_json(
                        200,
                        {
                            "brand": "LIFEWISE",
                            "plans": list(PLANS.values()),
                            "gateway": gw,
                            "settings": settings,
                            "stats": stats,
                        },
                    )
                    return

                if method == "GET" and path == "/api/portal/me":
                    user, payload = self._get_session_auth(conn)
                    if not user or not payload:
                        self._send_json(
                            200,
                            {
                                "authenticated": False,
                                "user": None,
                                "membership": {"plan_code": "free", "plan_name": "Free Open Access", "is_pro": False},
                                "gateway": get_payment_gateway_status(),
                            },
                        )
                        return
                    touch_user_streak(conn, user["id"])
                    membership = get_user_membership(conn, user["id"])
                    orders = [
                        dict(r)
                        for r in conn.execute(
                            "SELECT order_ref, plan_code, amount_inr, provider, status, created_at, paid_at FROM subscription_orders WHERE user_id = ? ORDER BY id DESC LIMIT 10",
                            (user["id"],),
                        ).fetchall()
                    ]
                    self._send_json(
                        200,
                        {
                            "authenticated": True,
                            "csrf_token": payload["csrf"],
                            "user": {
                                "id": user["id"],
                                "email": user["email"],
                                "full_name": user["full_name"],
                                "role": user["role"],
                                "streak_days": user["streak_days"],
                            },
                            "membership": membership,
                            "orders": orders,
                            "gateway": get_payment_gateway_status(),
                        },
                    )
                    return

                # Unified Portal Sign Up / Sign In / Logout
                if method == "POST" and path == "/api/portal/auth/register":
                    if not check_rate_limit(f"p_auth:{self._client_ip()}", 25, 60):
                        self._send_json(429, {"error": "Too many attempts. Wait a minute."})
                        return
                    data = self._read_json_body()
                    name = (data.get("full_name") or "").strip()
                    email = validate_email(data.get("email", ""))
                    pw_err = validate_password_strength(data.get("password", ""))
                    if len(name) < 2:
                        self._send_json(400, {"error": "Please enter your full name."})
                        return
                    if not email:
                        self._send_json(400, {"error": "Please enter a valid email address."})
                        return
                    if pw_err:
                        self._send_json(400, {"error": pw_err})
                        return
                    if conn.execute("SELECT id FROM users WHERE email = ?", (email,)).fetchone():
                        self._send_json(409, {"error": "Email already registered. Sign in instead."})
                        return
                    now = now_iso()
                    cur = conn.execute(
                        "INSERT INTO users (email, full_name, password_hash, role, onboarding_completed, created_at, last_active_date, streak_days) VALUES (?, ?, ?, 'learner', 0, ?, ?, 1)",
                        (email, name, hash_password(data["password"]), now, today_ist_str()),
                    )
                    uid = cur.lastrowid
                    conn.execute("INSERT INTO user_profiles (user_id, updated_at) VALUES (?, ?)", (uid, now))
                    conn.execute("INSERT INTO memberships (user_id, plan_code, status, updated_at) VALUES (?, 'free', 'active', ?)", (uid, now))
                    user = conn.execute("SELECT * FROM users WHERE id = ?", (uid,)).fetchone()
                    token, csrf = create_session_token(uid, user["session_version"])
                    self._send_json(
                        201,
                        {
                            "authenticated": True,
                            "csrf_token": csrf,
                            "user": {"id": uid, "email": email, "full_name": name, "role": "learner"},
                            "membership": get_user_membership(conn, uid),
                        },
                        [self._session_cookie_header(token)],
                    )
                    return

                if method == "POST" and path == "/api/portal/auth/login":
                    if not check_rate_limit(f"p_auth:{self._client_ip()}", 25, 60):
                        self._send_json(429, {"error": "Too many attempts. Wait a minute."})
                        return
                    data = self._read_json_body()
                    email = validate_email(data.get("email", ""))
                    pw = data.get("password", "")
                    user = conn.execute("SELECT * FROM users WHERE email = ?", (email or "",)).fetchone()
                    if not user or not user["is_active"] or not verify_password(pw, user["password_hash"]):
                        self._send_json(401, {"error": "Invalid email or password."})
                        return
                    touch_user_streak(conn, user["id"])
                    token, csrf = create_session_token(user["id"], user["session_version"])
                    self._send_json(
                        200,
                        {
                            "authenticated": True,
                            "csrf_token": csrf,
                            "user": {"id": user["id"], "email": user["email"], "full_name": user["full_name"], "role": user["role"]},
                            "membership": get_user_membership(conn, user["id"]),
                        },
                        [self._session_cookie_header(token)],
                    )
                    return

                if method == "POST" and path == "/api/portal/auth/logout":
                    self._send_json(200, {"authenticated": False}, [self._session_cookie_header("", clear=True)])
                    return

                # Subscription Checkout & Test-Mode Activation
                if method == "POST" and path == "/api/portal/billing/checkout":
                    auth = self._require_auth(conn, check_csrf=True)
                    if not auth:
                        return
                    user, _ = auth
                    data = self._read_json_body()
                    settings = get_portal_settings(conn)
                    status, res = create_checkout_order(
                        conn,
                        user,
                        data.get("plan_code", "pro_monthly"),
                        data.get("provider", "razorpay"),
                        settings.get("site_base_url", "http://127.0.0.1:8000"),
                    )
                    self._send_json(status, res)
                    return

                if method == "POST" and path == "/api/portal/billing/test-complete":
                    auth = self._require_auth(conn, check_csrf=True)
                    if not auth:
                        return
                    user, _ = auth
                    data = self._read_json_body()
                    status, res = complete_test_order(conn, user["id"], str(data.get("order_ref", "")))
                    self._send_json(status, res)
                    return

                if method == "POST" and path == "/api/portal/billing/cancel":
                    auth = self._require_auth(conn, check_csrf=True)
                    if not auth:
                        return
                    user, _ = auth
                    membership = cancel_membership(conn, user["id"])
                    self._send_json(200, {"membership": membership, "message": "Subscription downgraded to Free Open Access."})
                    return

                # Creator / Owner Revenue & Release Links Dashboard
                if method == "GET" and path == "/api/portal/admin/overview":
                    auth = self._require_admin(conn, check_csrf=False)
                    if not auth:
                        return
                    self._send_json(
                        200,
                        {
                            "revenue": get_revenue_summary(conn),
                            "settings": get_portal_settings(conn),
                            "gateway": get_payment_gateway_status(),
                        },
                    )
                    return

                if method == "PUT" and path == "/api/portal/admin/settings":
                    auth = self._require_admin(conn, check_csrf=True)
                    if not auth:
                        return
                    data = self._read_json_body()
                    settings = update_portal_settings(conn, data)
                    self._send_json(200, {"settings": settings})
                    return

                self._send_json(404, {"error": "Portal endpoint not found."})
        except ValueError as exc:
            self._send_json(400, {"error": str(exc)})
        except Exception as exc:
            self._active_conn = None
            self._send_json(500, {"error": f"Portal server error: {exc}"})
        finally:
            self._active_conn = None


def create_server(host: str = HOST, port: int = PORT) -> ThreadingHTTPServer:
    init_portal_db()
    ARCADE_HUB.start()
    return ThreadingHTTPServer((host, port), PortalHandler)


def main() -> None:
    srv = create_server()
    print(f"LIFEWISE Unified Portal running at http://{HOST}:{PORT}", flush=True)
    print(f"  -> Portal Website: http://{HOST}:{PORT}/", flush=True)
    print(f"  -> LIFEWISE INDIA App: http://{HOST}:{PORT}/app/", flush=True)
    print(f"  -> LIFE — THE REAL WORLD Game: http://{HOST}:{PORT}/game/", flush=True)
    print(f"  -> BlockCity 3D Multiplayer Arcade: http://{HOST}:{PORT}/arcade/", flush=True)
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        print("\nShutting down LIFEWISE Unified Portal...")
    finally:
        ARCADE_HUB.stop()
        srv.server_close()


if __name__ == "__main__":
    main()
