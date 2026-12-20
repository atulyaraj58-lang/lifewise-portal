"""SQLite persistence layer for LIFE — THE REAL WORLD save slots & recovery."""

import json
import os
import sqlite3
from contextlib import contextmanager
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any, Dict, Iterator, List, Optional

BASE_DIR = Path(__file__).resolve().parent.parent
DATA_DIR = BASE_DIR / "data"
DATA_DIR.mkdir(parents=True, exist_ok=True)
DB_PATH = Path(os.environ.get("LIFE_GAME_DB_PATH", str(DATA_DIR / "life_game.db")))
IST = timezone(timedelta(hours=5, minutes=30))


def now_iso() -> str:
    return datetime.now(IST).isoformat(timespec="seconds")


def get_connection(db_path: Optional[Path] = None) -> sqlite3.Connection:
    target = db_path or DB_PATH
    target.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(str(target), check_same_thread=False)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA journal_mode = WAL;")
    return conn


@contextmanager
def db_session(db_path: Optional[Path] = None) -> Iterator[sqlite3.Connection]:
    conn = get_connection(db_path)
    try:
        yield conn
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


SCHEMA_SQL = """
CREATE TABLE IF NOT EXISTS save_slots (
    slot_key TEXT PRIMARY KEY,
    slot_label TEXT NOT NULL,
    player_name TEXT NOT NULL DEFAULT 'Citizen',
    day_number INTEGER NOT NULL DEFAULT 1,
    cash_inr REAL NOT NULL DEFAULT 0,
    bank_inr REAL NOT NULL DEFAULT 0,
    cibil_score INTEGER NOT NULL DEFAULT 700,
    career_title TEXT NOT NULL DEFAULT 'Unemployed',
    location_label TEXT NOT NULL DEFAULT 'Naya Nagar',
    state_json TEXT NOT NULL,
    updated_at TEXT NOT NULL
);
"""


def init_db(db_path: Optional[Path] = None) -> None:
    with db_session(db_path) as conn:
        conn.executescript(SCHEMA_SQL)


def list_saves(conn: sqlite3.Connection) -> List[Dict[str, Any]]:
    rows = conn.execute(
        """
        SELECT slot_key, slot_label, player_name, day_number, cash_inr, bank_inr,
               cibil_score, career_title, location_label, updated_at
        FROM save_slots
        ORDER BY CASE WHEN slot_key = 'autosave' THEN 0 ELSE 1 END, updated_at DESC
        """
    ).fetchall()
    return [dict(r) for r in rows]


def load_save(conn: sqlite3.Connection, slot_key: str) -> Optional[Dict[str, Any]]:
    row = conn.execute("SELECT * FROM save_slots WHERE slot_key = ?", (slot_key,)).fetchone()
    if not row:
        return None
    d = dict(row)
    d["state"] = json.loads(d.pop("state_json"))
    return d


def upsert_save(conn: sqlite3.Connection, slot_key: str, payload: Dict[str, Any]) -> Dict[str, Any]:
    state = payload.get("state")
    if not isinstance(state, dict):
        raise ValueError("Missing valid simulation state object.")

    char = state.get("character", {})
    fin = state.get("finance", {})
    career = state.get("career", {})
    world = state.get("world", {})

    slot_label = str(payload.get("slot_label") or slot_key)[:60]
    player_name = str(char.get("name") or "Citizen")[:60]
    day_number = int(world.get("day", 1))
    cash_inr = float(fin.get("cash", 0))
    bank_inr = float(fin.get("bankBalance", 0))
    cibil_score = int(fin.get("cibil", 700))
    career_title = str((career.get("currentJob") or {}).get("title") or "Job Seeker")[:80]
    location_label = str(world.get("zoneLabel") or "Naya Nagar")[:80]
    updated_at = now_iso()

    conn.execute(
        """
        INSERT INTO save_slots (
            slot_key, slot_label, player_name, day_number, cash_inr, bank_inr,
            cibil_score, career_title, location_label, state_json, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(slot_key) DO UPDATE SET
            slot_label = excluded.slot_label,
            player_name = excluded.player_name,
            day_number = excluded.day_number,
            cash_inr = excluded.cash_inr,
            bank_inr = excluded.bank_inr,
            cibil_score = excluded.cibil_score,
            career_title = excluded.career_title,
            location_label = excluded.location_label,
            state_json = excluded.state_json,
            updated_at = excluded.updated_at
        """,
        (
            slot_key,
            slot_label,
            player_name,
            day_number,
            cash_inr,
            bank_inr,
            cibil_score,
            career_title,
            location_label,
            json.dumps(state),
            updated_at,
        ),
    )
    return {
        "slot_key": slot_key,
        "slot_label": slot_label,
        "player_name": player_name,
        "day_number": day_number,
        "cash_inr": cash_inr,
        "bank_inr": bank_inr,
        "cibil_score": cibil_score,
        "career_title": career_title,
        "location_label": location_label,
        "updated_at": updated_at,
    }


def delete_save(conn: sqlite3.Connection, slot_key: str) -> bool:
    cur = conn.execute("DELETE FROM save_slots WHERE slot_key = ?", (slot_key,))
    return cur.rowcount > 0
