"""Sandbox-safe verification for BlockCity Arcade mounted inside lifewise-portal."""

from __future__ import annotations

import asyncio
import io
import json
import os
import struct
import sys
import tempfile
import time
import unittest
from pathlib import Path

PORTAL_DIR = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(PORTAL_DIR))

_TMP = tempfile.TemporaryDirectory()
os.environ["LIFEWISE_DB_PATH"] = str(Path(_TMP.name) / "portal.db")
os.environ["LIFE_GAME_DB_PATH"] = str(Path(_TMP.name) / "portal.db")
os.environ["LIFEWISE_ARCADE_DB_PATH"] = str(Path(_TMP.name) / "arcade.db")

import server as portal_server  # noqa: E402


class FakeSocket:
    def __init__(self) -> None:
        self.sent = bytearray()
        self.closed = False

    def sendall(self, data: bytes) -> None:
        self.sent.extend(data)

    def close(self) -> None:
        self.closed = True


def decode_ws_frames(raw: bytes) -> list[dict]:
    msgs = []
    pos = 0
    while pos + 2 <= len(raw):
        opcode = raw[pos] & 0x0F
        length = raw[pos + 1] & 0x7F
        pos += 2
        if length == 126:
            length = struct.unpack("!H", raw[pos : pos + 2])[0]
            pos += 2
        elif length == 127:
            length = struct.unpack("!Q", raw[pos : pos + 8])[0]
            pos += 8
        payload = raw[pos : pos + length]
        pos += length
        if opcode == 0x1:
            msgs.append(json.loads(payload.decode("utf-8")))
    return msgs


class DummyHandler(portal_server.PortalHandler):
    """Runs PortalHandler.do_GET without opening real TCP sockets."""

    def __init__(self, path: str) -> None:
        self.command = "GET"
        self.path = path
        self.request_version = "HTTP/1.1"
        self.requestline = f"GET {path} HTTP/1.1"
        self.headers = {}
        self.rfile = io.BytesIO(b"")
        self.wfile = io.BytesIO()
        self.close_connection = True
        self.client_address = ("127.0.0.1", 54321)


class TestPortalArcadeIntegration(unittest.TestCase):
    @classmethod
    def tearDownClass(cls) -> None:
        portal_server.ARCADE_HUB.stop()
        _TMP.cleanup()

    def _get(self, path: str) -> bytes:
        h = DummyHandler(path)
        h.do_GET()
        return h.wfile.getvalue()

    def test_portal_and_arcade_http_routes(self) -> None:
        portal_server.init_portal_db()
        home = self._get("/")
        self.assertIn(b"HTTP/1.1 200 OK", home)
        self.assertIn(b"BLOCKCITY 3D ARCADE", home)
        self.assertIn(b"/arcade/", home)

        sitemap = self._get("/sitemap.xml")
        self.assertIn(b"/arcade/", sitemap)

        srv_list = self._get("/arcade/api/servers")
        self.assertIn(b"Central Block Plaza #1", srv_list)
        self.assertIn(b"Access-Control-Allow-Origin: *", srv_list)

        ver = self._get("/arcade/api/app-version")
        self.assertIn(b"/arcade/download/blockcity.apk", ver)

        dl = self._get("/arcade/download")
        self.assertIn(b"BlockCity 3D Arcade", dl)

        idx = self._get("/arcade/")
        self.assertIn(b"BlockCity 3D", idx)

        js = self._get("/arcade/net.js")
        self.assertIn(b"detectMountPrefix", js)

    def test_arcade_hub_ws_thread_bridge(self) -> None:
        hub = portal_server.ARCADE_HUB
        hub.start()
        try:
            sock1 = FakeSocket()
            sock2 = FakeSocket()
            c1 = portal_server.arcade_hub_mod.ThreadedWSConn(io.BytesIO(b""), sock1)
            c2 = portal_server.arcade_hub_mod.ThreadedWSConn(io.BytesIO(b""), sock2)

            async def flow() -> None:
                await hub._dispatch_ws(c1, {"type": "hello", "playerId": "u1", "name": "Atul"})
                await hub._dispatch_ws(c2, {"type": "hello", "playerId": "u2", "name": "Friend"})
                await hub._dispatch_ws(c1, {"type": "chat", "text": "Hello Portal!"})
                await hub._dispatch_ws(c1, {"type": "join_room", "gameType": "spleef"})

            asyncio.run_coroutine_threadsafe(flow(), hub.loop).result(timeout=3.0)
            time.sleep(0.15)  # allow writer threads to flush queues

            m1 = decode_ws_frames(bytes(sock1.sent))
            m2 = decode_ws_frames(bytes(sock2.sent))
            self.assertTrue(any(m.get("type") == "room_joined" and m["room"]["gameType"] == "city" for m in m1))
            self.assertTrue(any(m.get("type") == "room_joined" and m["room"]["gameType"] == "spleef" for m in m1))
            self.assertTrue(any(m.get("type") == "chat" and m["text"] == "Hello Portal!" for m in m2))

            asyncio.run_coroutine_threadsafe(hub._cleanup_conn(c1), hub.loop).result(timeout=2.0)
            asyncio.run_coroutine_threadsafe(hub._cleanup_conn(c2), hub.loop).result(timeout=2.0)
        finally:
            hub.stop()


if __name__ == "__main__":
    unittest.main()
