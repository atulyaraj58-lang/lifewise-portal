"""Threaded-HTTP to Asyncio WebSocket Hub for mounting BlockCity Arcade inside lifewise-portal."""

from __future__ import annotations

import asyncio
import base64
import hashlib
import json
import os
import queue
import sqlite3
import struct
import sys
import threading
import time
import uuid
from pathlib import Path
from typing import Any, BinaryIO, Dict, List, Optional, Set, Tuple

ARCADE_SERVER_DIR = Path(__file__).resolve().parent
if str(ARCADE_SERVER_DIR) not in sys.path:
    sys.path.insert(0, str(ARCADE_SERVER_DIR))

from rooms import PlayerState, RoomManager  # noqa: E402

APP_VERSION = "1.0.0"
APP_VERSION_CODE = 1
WS_GUID = "258EAFA5-E914-47DA-95CA-C5AB0DC85B11"
TICK_HZ = 15.0

PORTAL_ROOT = ARCADE_SERVER_DIR.parent.parent.parent
DEFAULT_ARCADE_DB = PORTAL_ROOT / "data" / "arcade.db"
APK_PATH = ARCADE_SERVER_DIR.parent / "downloads" / "blockcity.apk"


class ArcadeDatabase:
    """SQLite persistence for BlockCity player profiles & sandbox blocks."""

    def __init__(self, db_path: Path) -> None:
        db_path.parent.mkdir(parents=True, exist_ok=True)
        self.conn = sqlite3.connect(str(db_path), check_same_thread=False)
        self.conn.execute("PRAGMA journal_mode=WAL;")
        self._lock = threading.Lock()
        self._init_tables()

    def _init_tables(self) -> None:
        with self._lock:
            self.conn.executescript(
                """
                CREATE TABLE IF NOT EXISTS players (
                    player_id TEXT PRIMARY KEY,
                    name TEXT NOT NULL,
                    skin_color TEXT NOT NULL DEFAULT '#38bdf8',
                    hat_id TEXT NOT NULL DEFAULT 'cap',
                    coins INTEGER NOT NULL DEFAULT 20,
                    wins INTEGER NOT NULL DEFAULT 0,
                    unlocked_hats TEXT NOT NULL DEFAULT 'cap,none',
                    updated_at REAL NOT NULL
                );
                CREATE TABLE IF NOT EXISTS sandbox_blocks (
                    room_id TEXT NOT NULL,
                    x INTEGER NOT NULL,
                    y INTEGER NOT NULL,
                    z INTEGER NOT NULL,
                    block_id INTEGER NOT NULL,
                    PRIMARY KEY (room_id, x, y, z)
                );
                """
            )
            self.conn.commit()

    def load_or_create_player(
        self, player_id: str, name: str, skin_color: str
    ) -> Dict[str, Any]:
        with self._lock:
            cur = self.conn.execute(
                "SELECT player_id, name, skin_color, hat_id, coins, wins, unlocked_hats "
                "FROM players WHERE player_id = ?",
                (player_id,),
            )
            row = cur.fetchone()
            if row:
                self.conn.execute(
                    "UPDATE players SET name = ?, skin_color = ?, updated_at = ? WHERE player_id = ?",
                    (name, skin_color, time.time(), player_id),
                )
                self.conn.commit()
                unlocked = {h for h in row[6].split(",") if h}
                unlocked.update({"none", "cap"})
                return {
                    "player_id": row[0],
                    "name": name,
                    "skin_color": skin_color,
                    "hat_id": row[3] if row[3] in unlocked else "cap",
                    "coins": int(row[4]),
                    "wins": int(row[5]),
                    "unlocked_hats": unlocked,
                }

            self.conn.execute(
                "INSERT INTO players (player_id, name, skin_color, hat_id, coins, wins, unlocked_hats, updated_at) "
                "VALUES (?, ?, ?, 'cap', 20, 0, 'cap,none', ?)",
                (player_id, name, skin_color, time.time()),
            )
            self.conn.commit()
            return {
                "player_id": player_id,
                "name": name,
                "skin_color": skin_color,
                "hat_id": "cap",
                "coins": 20,
                "wins": 0,
                "unlocked_hats": {"none", "cap"},
            }

    def save_player(
        self,
        player_id: str,
        name: str,
        skin_color: str,
        hat_id: str,
        coins: int,
        wins: int,
        unlocked_hats: str,
    ) -> None:
        with self._lock:
            self.conn.execute(
                """
                INSERT INTO players (player_id, name, skin_color, hat_id, coins, wins, unlocked_hats, updated_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                ON CONFLICT(player_id) DO UPDATE SET
                    name = excluded.name,
                    skin_color = excluded.skin_color,
                    hat_id = excluded.hat_id,
                    coins = excluded.coins,
                    wins = excluded.wins,
                    unlocked_hats = excluded.unlocked_hats,
                    updated_at = excluded.updated_at
                """,
                (player_id, name, skin_color, hat_id, coins, wins, unlocked_hats, time.time()),
            )
            self.conn.commit()

    def save_sandbox_block(
        self, room_id: str, x: int, y: int, z: int, block_id: int
    ) -> None:
        with self._lock:
            self.conn.execute(
                """
                INSERT INTO sandbox_blocks (room_id, x, y, z, block_id)
                VALUES (?, ?, ?, ?, ?)
                ON CONFLICT(room_id, x, y, z) DO UPDATE SET block_id = excluded.block_id
                """,
                (room_id, x, y, z, block_id),
            )
            self.conn.commit()

    def load_sandbox_blocks(self, room_id: str) -> List[Tuple[int, int, int, int]]:
        with self._lock:
            cur = self.conn.execute(
                "SELECT x, y, z, block_id FROM sandbox_blocks WHERE room_id = ?",
                (room_id,),
            )
            return [(int(r[0]), int(r[1]), int(r[2]), int(r[3])) for r in cur.fetchall()]


def _build_ws_frame(opcode: int, payload: bytes) -> bytes:
    header = bytearray([0x80 | (opcode & 0x0F)])
    n = len(payload)
    if n < 126:
        header.append(n)
    elif n < 65536:
        header.append(126)
        header.extend(struct.pack("!H", n))
    else:
        header.append(127)
        header.extend(struct.pack("!Q", n))
    return bytes(header) + payload


class ThreadedWSConn:
    """Thread-safe RFC 6455 client connection bridging ThreadingHTTPServer and asyncio RoomManager."""

    def __init__(self, rfile: BinaryIO, sock: Any) -> None:
        self.rfile = rfile
        self.sock = sock
        self.closed = False
        self.player: Optional[PlayerState] = None
        self._outbox: queue.SimpleQueue[Optional[bytes]] = queue.SimpleQueue()
        self._writer = threading.Thread(target=self._write_loop, daemon=True)
        self._writer.start()

    def _write_loop(self) -> None:
        while True:
            frame = self._outbox.get()
            if frame is None:
                break
            try:
                self.sock.sendall(frame)
            except Exception:
                self.closed = True
                break

    def enqueue_frame(self, opcode: int, payload: bytes) -> None:
        if not self.closed:
            self._outbox.put(_build_ws_frame(opcode, payload))

    async def send_json(self, data: Dict[str, Any]) -> None:
        raw = json.dumps(data, separators=(",", ":")).encode("utf-8")
        self.enqueue_frame(0x1, raw)

    async def close(self) -> None:
        if self.closed:
            return
        self.closed = True
        self._outbox.put(None)
        try:
            self.sock.close()
        except Exception:
            pass

    def _read_exact(self, n: int) -> Optional[bytes]:
        buf = bytearray()
        while len(buf) < n:
            chunk = self.rfile.read(n - len(buf))
            if not chunk:
                return None
            buf.extend(chunk)
        return bytes(buf)

    def read_next_message_sync(self) -> Optional[str]:
        fragments: List[bytes] = []
        while not self.closed:
            hdr = self._read_exact(2)
            if not hdr:
                return None
            b1, b2 = hdr[0], hdr[1]
            fin = (b1 & 0x80) != 0
            opcode = b1 & 0x0F
            masked = (b2 & 0x80) != 0
            length = b2 & 0x7F

            if length == 126:
                ext = self._read_exact(2)
                if not ext:
                    return None
                length = struct.unpack("!H", ext)[0]
            elif length == 127:
                ext = self._read_exact(8)
                if not ext:
                    return None
                length = struct.unpack("!Q", ext)[0]

            if length > 4 * 1024 * 1024:
                return None

            mask_key = self._read_exact(4) if masked else b""
            if masked and mask_key is None:
                return None
            payload = self._read_exact(length) if length else b""
            if length and payload is None:
                return None

            if masked and payload and mask_key:
                unmasked = bytearray(length)
                for i in range(length):
                    unmasked[i] = payload[i] ^ mask_key[i & 3]
                payload = bytes(unmasked)

            if opcode == 0x8:
                self.enqueue_frame(0x8, b"")
                return None
            if opcode == 0x9:
                self.enqueue_frame(0xA, payload)
                continue
            if opcode == 0xA:
                continue
            if opcode in (0x1, 0x0):
                fragments.append(payload)
                if fin:
                    return b"".join(fragments).decode("utf-8", errors="replace")
        return None


class ArcadeHub:
    """Runs RoomManager & 15 Hz game ticks in a background asyncio thread."""

    def __init__(self, db_path: Optional[Path] = None) -> None:
        resolved_db = db_path or Path(os.environ.get("LIFEWISE_ARCADE_DB_PATH", str(DEFAULT_ARCADE_DB)))
        self.db = ArcadeDatabase(resolved_db)
        self.connections: Set[ThreadedWSConn] = set()
        self.manager = RoomManager(
            send_fn=self._send_ws,
            save_profile_fn=self.db.save_player,
            save_sandbox_block_fn=self.db.save_sandbox_block,
            load_sandbox_blocks_fn=self.db.load_sandbox_blocks,
        )
        self.loop: Optional[asyncio.AbstractEventLoop] = None
        self._thread: Optional[threading.Thread] = None
        self._ready = threading.Event()
        self._stop_event: Optional[asyncio.Event] = None

    async def _send_ws(self, conn: ThreadedWSConn, payload: Dict[str, Any]) -> None:
        await conn.send_json(payload)

    def start(self) -> None:
        if self._thread and self._thread.is_alive():
            return
        self._ready.clear()
        self._thread = threading.Thread(target=self._run_loop, daemon=True)
        self._thread.start()
        self._ready.wait(timeout=5.0)

    def stop(self) -> None:
        if self.loop and not self.loop.is_closed() and self._stop_event:
            try:
                self.loop.call_soon_threadsafe(self._stop_event.set)
            except RuntimeError:
                pass
        if self._thread:
            self._thread.join(timeout=2.0)
        self._thread = None
        self.loop = None
        self._stop_event = None

    def _run_loop(self) -> None:
        loop = asyncio.new_event_loop()
        asyncio.set_event_loop(loop)
        self.loop = loop
        self._stop_event = asyncio.Event()
        self._ready.set()
        loop.run_until_complete(self._tick_until_stopped())
        loop.close()

    async def _tick_until_stopped(self) -> None:
        dt = 1.0 / TICK_HZ
        last = time.monotonic()
        assert self._stop_event is not None
        while not self._stop_event.is_set():
            await asyncio.sleep(dt)
            now = time.monotonic()
            elapsed = min(0.25, max(0.01, now - last))
            last = now
            try:
                await self.manager.tick_all(elapsed)
            except Exception as exc:
                print(f"[arcade tick error] {exc}")

    def get_directory(self) -> Dict[str, Any]:
        if not self.loop or self.loop.is_closed():
            return self.manager.get_directory()
        fut = asyncio.run_coroutine_threadsafe(self._async_directory(), self.loop)
        return fut.result(timeout=2.0)

    async def _async_directory(self) -> Dict[str, Any]:
        return self.manager.get_directory()

    def get_version_info(self) -> Dict[str, Any]:
        apk_exists = APK_PATH.exists()
        return {
            "version": APP_VERSION,
            "versionCode": APP_VERSION_CODE,
            "apkAvailable": apk_exists,
            "apkSizeBytes": APK_PATH.stat().st_size if apk_exists else 0,
            "apkUrl": "/arcade/download/blockcity.apk",
        }

    def render_download_html(self) -> str:
        apk_ready = APK_PATH.exists()
        apk_size_mb = (
            f"{APK_PATH.stat().st_size / (1024 * 1024):.1f} MB" if apk_ready else "Not built yet"
        )
        apk_btn = (
            f'<a class="btn primary" href="/arcade/download/blockcity.apk">Download Android APK ({apk_size_mb})</a>'
            if apk_ready
            else '<div class="notice">APK file not compiled yet. Run <code>./scripts/build_apk.sh</code> inside <code>blockcity-arcade/</code> and copy to <code>subapps/arcade/downloads/blockcity.apk</code>, or play directly in browser below!</div>'
        )
        return f"""<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>Download BlockCity 3D Arcade</title>
  <style>
    body {{ font-family: system-ui, -apple-system, sans-serif; background:#0f172a; color:#f8fafc; margin:0; padding:24px; display:flex; justify-content:center; }}
    .card {{ max-width:560px; width:100%; background:#1e293b; border:2px solid #38bdf8; border-radius:18px; padding:28px; box-shadow:0 20px 50px rgba(0,0,0,.45); }}
    h1 {{ margin-top:0; font-size:28px; color:#38bdf8; }}
    .tag {{ display:inline-block; background:#0ea5e933; color:#7dd3fc; padding:4px 10px; border-radius:999px; font-size:13px; margin-bottom:12px; }}
    .btn {{ display:block; text-align:center; padding:14px 18px; border-radius:12px; font-weight:700; text-decoration:none; margin:12px 0; }}
    .btn.primary {{ background:#10b981; color:#052e16; }}
    .btn.secondary {{ background:#334155; color:#f8fafc; }}
    .notice {{ background:#7c2d12; border:1px solid #fb923c; padding:12px; border-radius:10px; font-size:14px; margin:12px 0; }}
    ol {{ color:#cbd5e1; line-height:1.65; padding-left:20px; }}
    code {{ background:#0f172a; padding:2px 6px; border-radius:6px; }}
  </style>
</head>
<body>
  <div class="card">
    <span class="tag">v{APP_VERSION} · LIFEWISE Portal Multiplayer</span>
    <h1>BlockCity 3D Arcade</h1>
    <p>Walk around a 3D voxel Hub City with friends, pick live servers with zero QR codes, and jump straight into <b>Sandbox Island</b>, <b>Block Spleef</b>, <b>TNT Bomb Tag</b>, and <b>Color Block Drop</b>.</p>
    {apk_btn}
    <a class="btn secondary" href="/arcade/">Play Now in Browser / Add to Home Screen</a>
    <a class="btn secondary" href="/">← Back to LIFEWISE Portal</a>
    <h3>How to Install on Home Screen</h3>
    <ol>
      <li>If APK is available, tap <b>Download Android APK</b> and install it once.</li>
      <li>Or tap <b>Play Now in Browser</b> above and choose Chrome/Safari <b>Add to Home Screen</b>!</li>
    </ol>
  </div>
</body>
</html>"""

    def compute_accept_key(self, ws_key: str) -> str:
        return base64.b64encode(
            hashlib.sha1((ws_key + WS_GUID).encode("utf-8")).digest()
        ).decode("ascii")

    def serve_ws(self, rfile: BinaryIO, sock: Any) -> None:
        self.start()
        assert self.loop is not None
        conn = ThreadedWSConn(rfile, sock)
        self.connections.add(conn)
        try:
            while not conn.closed:
                raw = conn.read_next_message_sync()
                if raw is None:
                    break
                try:
                    msg = json.loads(raw)
                except json.JSONDecodeError:
                    continue
                fut = asyncio.run_coroutine_threadsafe(
                    self._dispatch_ws(conn, msg), self.loop
                )
                fut.result(timeout=5.0)
        except Exception:
            pass
        finally:
            self.connections.discard(conn)
            if self.loop and not self.loop.is_closed():
                try:
                    asyncio.run_coroutine_threadsafe(
                        self._cleanup_conn(conn), self.loop
                    ).result(timeout=3.0)
                except Exception:
                    pass

    async def _cleanup_conn(self, conn: ThreadedWSConn) -> None:
        if conn.player is not None:
            p = conn.player
            room = self.manager.rooms.get(p.room_id)
            if room is not None:
                await room.remove_player(p.player_id)
            if self.manager.players_by_id.get(p.player_id) is p:
                self.manager.players_by_id.pop(p.player_id, None)
        await conn.close()

    async def _dispatch_ws(self, conn: ThreadedWSConn, msg: Dict[str, Any]) -> None:
        mtype = msg.get("type")

        if mtype == "ping":
            await conn.send_json({"type": "pong", "t": msg.get("t", 0)})
            return

        if mtype == "list_servers":
            await conn.send_json(
                {"type": "servers", "directory": self.manager.get_directory()}
            )
            return

        if mtype == "hello":
            pid = str(msg.get("playerId") or uuid.uuid4().hex[:12])[:36]
            name = str(msg.get("name") or "Builder").strip()[:16] or "Builder"
            skin = str(msg.get("skin") or "#38bdf8")[:16]
            preferred_room = msg.get("roomId")
            preferred_type = str(msg.get("gameType") or "city")

            existing = self.manager.players_by_id.get(pid)
            if existing is not None and existing.conn is not conn:
                old_room = self.manager.rooms.get(existing.room_id)
                if old_room:
                    await old_room.remove_player(pid)
                await existing.conn.close()

            prof = self.db.load_or_create_player(pid, name, skin)
            p = PlayerState(
                conn=conn,
                player_id=pid,
                name=prof["name"],
                skin_color=prof["skin_color"],
                hat_id=prof["hat_id"],
                unlocked_hats=prof["unlocked_hats"],
                coins=prof["coins"],
                wins=prof["wins"],
            )
            conn.player = p
            self.manager.players_by_id[pid] = p
            target = self.manager.find_best_room(preferred_type, preferred_room)
            await target.add_player(p)
            return

        p = conn.player
        if p is None:
            return

        if mtype == "move":
            room = self.manager.rooms.get(p.room_id)
            if room:
                await room.handle_move(p, msg)
        elif mtype == "action":
            room = self.manager.rooms.get(p.room_id)
            if room:
                await room.handle_action(p, msg)
        elif mtype == "chat":
            room = self.manager.rooms.get(p.room_id)
            if room:
                await room.handle_chat(p, str(msg.get("text", "")))
        elif mtype == "join_room":
            game_type = str(msg.get("gameType") or "city")
            room_id = msg.get("roomId")
            await self.manager.move_player_to_room(p, game_type, room_id)
        elif mtype == "create_room":
            game_type = str(msg.get("gameType") or "city")
            new_room = self.manager.create_overflow_room(game_type)
            await self.manager.move_player_to_room(p, game_type, new_room.room_id)
