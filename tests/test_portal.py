"""End-to-end integration tests for LIFEWISE Unified Portal (App + Game + Subscriptions + SEO)."""

import hashlib
import hmac
import http.cookiejar
import json
import os
import tempfile
import threading
import unittest
import urllib.error
import urllib.request
from pathlib import Path

_TMP_DIR = tempfile.TemporaryDirectory()
_TEST_DB = str(Path(_TMP_DIR.name) / "test_portal.db")
os.environ["LIFEWISE_DB_PATH"] = _TEST_DB
os.environ["LIFE_GAME_DB_PATH"] = _TEST_DB
os.environ["LIFEWISE_SECRET_KEY"] = "portal_test_secret_key_for_hmac_sessions_32bytes"

from server import create_server  # noqa: E402
from backend.config import DEFAULT_ADMIN_EMAIL, DEFAULT_ADMIN_PASSWORD  # noqa: E402


class PortalClient:
    def __init__(self, base_url: str):
        self.base_url = base_url
        self.jar = http.cookiejar.CookieJar()
        self.opener = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(self.jar))
        self.csrf_token = ""

    def req(self, method: str, path: str, body=None, extra_headers=None, raw_bytes=None):
        headers = {"Accept": "application/json", **(extra_headers or {})}
        data = raw_bytes
        if body is not None:
            headers["Content-Type"] = "application/json"
            data = json.dumps(body).encode("utf-8")
        if method in ("POST", "PUT", "PATCH", "DELETE") and self.csrf_token:
            headers["X-CSRF-Token"] = self.csrf_token
        r = urllib.request.Request(f"{self.base_url}{path}", data=data, headers=headers, method=method)
        try:
            with self.opener.open(r, timeout=10) as resp:
                raw = resp.read().decode("utf-8")
                ctype = resp.headers.get("Content-Type", "")
                parsed = json.loads(raw) if raw and ctype.startswith("application/json") else raw
                if isinstance(parsed, dict) and parsed.get("csrf_token"):
                    self.csrf_token = parsed["csrf_token"]
                return resp.status, parsed
        except urllib.error.HTTPError as e:
            raw = e.read().decode("utf-8")
            try:
                parsed = json.loads(raw) if raw else {}
            except Exception:
                parsed = raw
            return e.code, parsed


class PortalIntegrationTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.server = create_server("127.0.0.1", 0)
        cls.port = cls.server.server_address[1]
        cls.base_url = f"http://127.0.0.1:{cls.port}"
        cls.thread = threading.Thread(target=cls.server.serve_forever, daemon=True)
        cls.thread.start()

    @classmethod
    def tearDownClass(cls):
        cls.server.shutdown()
        cls.server.server_close()
        _TMP_DIR.cleanup()

    def test_01_portal_subapps_and_seo_routes(self):
        c = PortalClient(self.base_url)

        st, ov = c.req("GET", "/api/portal/overview")
        self.assertEqual(st, 200)
        self.assertEqual(ov["stats"]["pillars"], 17)
        self.assertEqual(len(ov["plans"]), 3)

        st, robots = c.req("GET", "/robots.txt")
        self.assertEqual(st, 200)
        self.assertIn("Sitemap:", robots)

        st, sitemap = c.req("GET", "/sitemap.xml")
        self.assertEqual(st, 200)
        self.assertIn("/app/", sitemap)
        self.assertIn("/game/", sitemap)
        self.assertIn("/arcade/", sitemap)

        # Verify /app/, /game/, and /arcade/ mount assets and APIs
        st, app_ov = c.req("GET", "/app/api/public/overview")
        self.assertEqual(st, 200)
        self.assertEqual(app_ov["stats"]["pillars"], 17)

        st, app_manifest = c.req("GET", "/app/manifest.webmanifest")
        self.assertEqual(st, 200)
        self.assertIn('"/app/#/home"', app_manifest)

        st, game_health = c.req("GET", "/game/api/health")
        self.assertEqual(st, 200)
        self.assertEqual(game_health["game"], "LIFE — THE REAL WORLD")

        st, game_manifest = c.req("GET", "/game/manifest.webmanifest")
        self.assertEqual(st, 200)
        self.assertIn('"/game/"', game_manifest)

        st, arcade_dir = c.req("GET", "/arcade/api/servers")
        self.assertEqual(st, 200)
        self.assertTrue(len(arcade_dir["cities"]) >= 2)

        st, arcade_html = c.req("GET", "/arcade/")
        self.assertEqual(st, 200)
        self.assertIn("BlockCity 3D", arcade_html)

    def test_02_unified_auth_subscription_and_cross_app_sync(self):
        user = PortalClient(self.base_url)

        # Register once on Portal
        st, reg = user.req(
            "POST",
            "/api/portal/auth/register",
            {"full_name": "Karan Mehta", "email": "karan@example.com", "password": "SecureUser#2026"},
        )
        self.assertEqual(st, 201)
        self.assertFalse(reg["membership"]["is_pro"])

        # Same cookie immediately signs user into /app/
        st, app_me = user.req("GET", "/app/api/auth/me")
        self.assertEqual(st, 200)
        self.assertTrue(app_me["authenticated"])
        self.assertEqual(app_me["user"]["email"], "karan@example.com")

        # Create sandbox checkout & simulate paid webhook
        st, order = user.req("POST", "/api/portal/billing/checkout", {"plan_code": "pro_monthly"})
        self.assertEqual(st, 201)
        self.assertEqual(order["mode"], "test_sandbox")

        st, done = user.req("POST", "/api/portal/billing/test-complete", {"order_ref": order["order_ref"]})
        self.assertEqual(st, 200)
        self.assertTrue(done["membership"]["is_pro"])

        # Verify unified /api/portal/me shows Pro active + order recorded
        st, me = user.req("GET", "/api/portal/me")
        self.assertTrue(me["membership"]["is_pro"])
        self.assertEqual(me["orders"][0]["status"], "paid")

        # Verify user-scoped 3D game cloud save works cleanly under /game/api/
        st, saved = user.req(
            "PUT",
            "/game/api/saves/slot_1",
            {
                "slot_label": "Karan Save",
                "state": {"character": {"name": "Karan"}, "finance": {"bankBalance": 50000}, "world": {"day": 3}},
            },
        )
        self.assertEqual(st, 200)
        self.assertTrue(saved["save"]["slot_key"].endswith("slot_1"))

        # Cancel Pro
        st, canc = user.req("POST", "/api/portal/billing/cancel", {})
        self.assertEqual(st, 200)
        self.assertFalse(canc["membership"]["is_pro"])

    def test_03_signed_live_webhook_and_owner_dashboard(self):
        # Register second user to receive webhook upgrade
        buyer = PortalClient(self.base_url)
        st, _ = buyer.req(
            "POST",
            "/api/portal/auth/register",
            {"full_name": "Neha Joshi", "email": "neha@example.com", "password": "NehaPass#2026"},
        )
        self.assertEqual(st, 201)
        st, order = buyer.req("POST", "/api/portal/billing/checkout", {"plan_code": "pro_annual"})
        order_ref = order["order_ref"]

        # Test real HMAC-SHA256 Razorpay webhook verification
        os.environ["RAZORPAY_WEBHOOK_SECRET"] = "rzp_test_wh_secret_123"
        try:
            payload = {
                "id": "evt_live_sim_001",
                "event": "payment_link.paid",
                "payload": {"payment_link": {"entity": {"reference_id": order_ref}}},
            }
            raw = json.dumps(payload).encode("utf-8")

            # Bad signature must fail 401
            st, _ = buyer.req(
                "POST",
                "/api/billing/webhook/razorpay",
                extra_headers={"Content-Type": "application/json", "X-Razorpay-Signature": "bad_sig"},
                raw_bytes=raw,
            )
            self.assertEqual(st, 401)

            # Valid signature activates pro_annual automatically
            sig = hmac.new(b"rzp_test_wh_secret_123", raw, hashlib.sha256).hexdigest()
            st, wh_res = buyer.req(
                "POST",
                "/api/billing/webhook/razorpay",
                extra_headers={"Content-Type": "application/json", "X-Razorpay-Signature": sig},
                raw_bytes=raw,
            )
            self.assertEqual(st, 200)
            self.assertEqual(wh_res["status"], "processed")

            st, me = buyer.req("GET", "/api/portal/me")
            self.assertTrue(me["membership"]["is_pro"])
            self.assertEqual(me["membership"]["plan_code"], "pro_annual")
        finally:
            os.environ.pop("RAZORPAY_WEBHOOK_SECRET", None)

        # Admin signs in & verifies Revenue Dashboard + SEO base URL update
        admin = PortalClient(self.base_url)
        st, _ = admin.req(
            "POST",
            "/api/portal/auth/login",
            {"email": DEFAULT_ADMIN_EMAIL, "password": DEFAULT_ADMIN_PASSWORD},
        )
        self.assertEqual(st, 200)
        st, ov = admin.req("GET", "/api/portal/admin/overview")
        self.assertEqual(st, 200)
        self.assertGreaterEqual(ov["revenue"]["gross_revenue_inr"], 1499)

        st, _ = admin.req("PUT", "/api/portal/admin/settings", {"site_base_url": "https://lifewise.example.in"})
        self.assertEqual(st, 200)
        st, sitemap = admin.req("GET", "/sitemap.xml")
        self.assertIn("https://lifewise.example.in/app/", sitemap)


if __name__ == "__main__":
    unittest.main(verbosity=2)
