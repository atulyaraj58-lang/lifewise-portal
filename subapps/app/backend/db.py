"""SQLite database initialization, schema management, FTS5 search, and queries."""

import json
import sqlite3
from contextlib import contextmanager
from datetime import date, datetime, timedelta, timezone
from pathlib import Path
from typing import Any, Dict, Iterator, List, Optional

from backend.auth import hash_password
from backend.config import DB_PATH, DEFAULT_ADMIN_EMAIL, DEFAULT_ADMIN_PASSWORD

IST = timezone(timedelta(hours=5, minutes=30))


def today_ist_str() -> str:
    return datetime.now(IST).strftime("%Y-%m-%d")


def now_iso() -> str:
    return datetime.now(IST).isoformat(timespec="seconds")


def get_connection(db_path: Optional[Path] = None) -> sqlite3.Connection:
    target = db_path or DB_PATH
    target.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(str(target), check_same_thread=False)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON;")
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
CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    email TEXT NOT NULL UNIQUE,
    full_name TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'learner' CHECK (role IN ('learner', 'admin')),
    session_version INTEGER NOT NULL DEFAULT 1,
    onboarding_completed INTEGER NOT NULL DEFAULT 0,
    save_search_history INTEGER NOT NULL DEFAULT 1,
    share_location_context INTEGER NOT NULL DEFAULT 1,
    theme_preference TEXT NOT NULL DEFAULT 'light' CHECK (theme_preference IN ('light', 'dark', 'system')),
    is_active INTEGER NOT NULL DEFAULT 1,
    last_active_date TEXT,
    streak_days INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS user_profiles (
    user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    age_group TEXT DEFAULT '',
    education_level TEXT DEFAULT '',
    occupation TEXT DEFAULT '',
    location_state TEXT DEFAULT '',
    location_city TEXT DEFAULT '',
    focus_areas_json TEXT NOT NULL DEFAULT '[]',
    life_stage TEXT DEFAULT '',
    learning_style TEXT DEFAULT 'balanced',
    updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS pillars (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    slug TEXT NOT NULL UNIQUE,
    number TEXT NOT NULL,
    title TEXT NOT NULL,
    tagline TEXT NOT NULL,
    description TEXT NOT NULL,
    icon_name TEXT NOT NULL DEFAULT 'compass',
    subcategories_json TEXT NOT NULL DEFAULT '[]',
    sort_order INTEGER NOT NULL DEFAULT 0,
    is_active INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS lessons (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    slug TEXT NOT NULL UNIQUE,
    pillar_id INTEGER NOT NULL REFERENCES pillars(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    subtitle TEXT NOT NULL DEFAULT '',
    format TEXT NOT NULL DEFAULT 'quick_knowledge' CHECK (format IN ('quick_knowledge', 'deep_learning', 'practical_guide')),
    difficulty TEXT NOT NULL DEFAULT 'Beginner' CHECK (difficulty IN ('Beginner', 'Intermediate', 'Applied')),
    read_minutes INTEGER NOT NULL DEFAULT 4,
    summary TEXT NOT NULL,
    explanation TEXT NOT NULL,
    why_it_matters TEXT NOT NULL,
    indian_example TEXT NOT NULL,
    key_points_json TEXT NOT NULL DEFAULT '[]',
    common_mistakes_json TEXT NOT NULL DEFAULT '[]',
    practical_application TEXT NOT NULL DEFAULT '',
    procedure_steps_json TEXT NOT NULL DEFAULT '{}',
    book_meta_json TEXT NOT NULL DEFAULT '{}',
    quiz_questions_json TEXT NOT NULL DEFAULT '[]',
    references_json TEXT NOT NULL DEFAULT '[]',
    related_slugs_json TEXT NOT NULL DEFAULT '[]',
    tags_json TEXT NOT NULL DEFAULT '[]',
    author_name TEXT NOT NULL DEFAULT 'LIFEWISE INDIA Editorial Desk',
    verified_date TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    is_published INTEGER NOT NULL DEFAULT 1,
    is_featured INTEGER NOT NULL DEFAULT 0,
    view_count INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS situation_guides (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    slug TEXT NOT NULL UNIQUE,
    title TEXT NOT NULL,
    subtitle TEXT NOT NULL DEFAULT '',
    category_tag TEXT NOT NULL DEFAULT 'Life Transition',
    what_is_happening TEXT NOT NULL,
    understand_first TEXT NOT NULL,
    what_to_do TEXT NOT NULL,
    steps_json TEXT NOT NULL DEFAULT '[]',
    required_docs_json TEXT NOT NULL DEFAULT '[]',
    common_mistakes_json TEXT NOT NULL DEFAULT '[]',
    risks_precautions_json TEXT NOT NULL DEFAULT '[]',
    official_links_json TEXT NOT NULL DEFAULT '[]',
    next_lessons_json TEXT NOT NULL DEFAULT '[]',
    verified_date TEXT NOT NULL,
    is_published INTEGER NOT NULL DEFAULT 1,
    sort_order INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS daily_insights (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    day_number INTEGER NOT NULL UNIQUE,
    title TEXT NOT NULL,
    concept_summary TEXT NOT NULL,
    why_today TEXT NOT NULL,
    quick_takeaway TEXT NOT NULL,
    lesson_slug TEXT NOT NULL,
    is_active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS learning_paths (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    slug TEXT NOT NULL UNIQUE,
    title TEXT NOT NULL,
    description TEXT NOT NULL,
    target_life_stage TEXT NOT NULL DEFAULT '',
    lesson_slugs_json TEXT NOT NULL DEFAULT '[]',
    is_published INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS user_lesson_progress (
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    lesson_id INTEGER NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,
    status TEXT NOT NULL DEFAULT 'viewed' CHECK (status IN ('viewed', 'completed')),
    quiz_score INTEGER,
    quiz_total INTEGER,
    view_count INTEGER NOT NULL DEFAULT 1,
    first_viewed_at TEXT NOT NULL,
    last_viewed_at TEXT NOT NULL,
    completed_at TEXT,
    PRIMARY KEY (user_id, lesson_id)
);

CREATE TABLE IF NOT EXISTS user_guide_progress (
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    guide_id INTEGER NOT NULL REFERENCES situation_guides(id) ON DELETE CASCADE,
    checked_steps_json TEXT NOT NULL DEFAULT '[]',
    completed INTEGER NOT NULL DEFAULT 0,
    updated_at TEXT NOT NULL,
    PRIMARY KEY (user_id, guide_id)
);

CREATE TABLE IF NOT EXISTS bookmarks (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    item_type TEXT NOT NULL CHECK (item_type IN ('lesson', 'guide')),
    item_id INTEGER NOT NULL,
    created_at TEXT NOT NULL,
    UNIQUE (user_id, item_type, item_id)
);

CREATE TABLE IF NOT EXISTS personal_goals (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    pillar_slug TEXT NOT NULL DEFAULT '',
    target_date TEXT DEFAULT '',
    is_completed INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS search_history (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    query TEXT NOT NULL,
    results_count INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS ai_conversations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS ai_messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    conversation_id INTEGER NOT NULL REFERENCES ai_conversations(id) ON DELETE CASCADE,
    role TEXT NOT NULL CHECK (role IN ('user', 'assistant')),
    content TEXT NOT NULL,
    citations_json TEXT NOT NULL DEFAULT '[]',
    provider TEXT NOT NULL DEFAULT 'grounded',
    created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS content_reports (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    item_type TEXT NOT NULL CHECK (item_type IN ('lesson', 'guide')),
    item_id INTEGER NOT NULL,
    item_title TEXT NOT NULL,
    reason TEXT NOT NULL,
    details TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'resolved', 'dismissed')),
    admin_note TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL,
    resolved_at TEXT
);

CREATE TABLE IF NOT EXISTS memberships (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
    plan_code TEXT NOT NULL DEFAULT 'free',
    status TEXT NOT NULL DEFAULT 'active',
    provider TEXT DEFAULT '',
    provider_customer_id TEXT DEFAULT '',
    provider_subscription_id TEXT DEFAULT '',
    current_period_end TEXT DEFAULT '',
    updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS webhook_events (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    provider TEXT NOT NULL,
    event_id TEXT NOT NULL UNIQUE,
    event_type TEXT NOT NULL,
    payload_json TEXT NOT NULL,
    processed INTEGER NOT NULL DEFAULT 0,
    received_at TEXT NOT NULL
);

CREATE VIRTUAL TABLE IF NOT EXISTS search_index USING fts5(
    item_type UNINDEXED,
    item_id UNINDEXED,
    slug UNINDEXED,
    pillar_title,
    title,
    body,
    tags
);
"""


def init_db(db_path: Optional[Path] = None, seed: bool = True) -> None:
    """Initialize schema, default users, and curriculum data if empty."""
    with db_session(db_path) as conn:
        conn.executescript(SCHEMA_SQL)
        _ensure_default_accounts(conn)
        if seed:
            count = conn.execute("SELECT COUNT(*) FROM pillars").fetchone()[0]
            if count == 0:
                from backend.seed_data import seed_all

                seed_all(conn)
                rebuild_search_index(conn)


def _ensure_default_accounts(conn: sqlite3.Connection) -> None:
    now = now_iso()
    # Seed admin account
    admin = conn.execute("SELECT id FROM users WHERE email = ?", (DEFAULT_ADMIN_EMAIL,)).fetchone()
    if not admin:
        cur = conn.execute(
            """
            INSERT INTO users (email, full_name, password_hash, role, onboarding_completed, created_at, last_active_date, streak_days)
            VALUES (?, ?, ?, 'admin', 1, ?, ?, 1)
            """,
            (DEFAULT_ADMIN_EMAIL, "Editorial Admin", hash_password(DEFAULT_ADMIN_PASSWORD), now, today_ist_str()),
        )
        admin_id = cur.lastrowid
        conn.execute(
            """
            INSERT INTO user_profiles (user_id, age_group, education_level, occupation, location_state, focus_areas_json, life_stage, learning_style, updated_at)
            VALUES (?, '26-30', 'Postgraduate', 'Salaried Professional', 'Delhi', ?, 'Living Independently', 'deep', ?)
            """,
            (admin_id, json.dumps(["financial-intelligence", "government-indian-systems"]), now),
        )
        conn.execute(
            "INSERT INTO memberships (user_id, plan_code, status, updated_at) VALUES (?, 'free', 'active', ?)",
            (admin_id, now),
        )

    # Seed sample learner account for effortless exploration
    demo_email = "learner@lifewiseindia.in"
    demo = conn.execute("SELECT id FROM users WHERE email = ?", (demo_email,)).fetchone()
    if not demo:
        cur = conn.execute(
            """
            INSERT INTO users (email, full_name, password_hash, role, onboarding_completed, created_at, last_active_date, streak_days)
            VALUES (?, ?, ?, 'learner', 1, ?, ?, 3)
            """,
            (demo_email, "Aarav Sharma", hash_password("LifewiseDemo#2026"), now, today_ist_str()),
        )
        demo_id = cur.lastrowid
        conn.execute(
            """
            INSERT INTO user_profiles (user_id, age_group, education_level, occupation, location_state, location_city, focus_areas_json, life_stage, learning_style, updated_at)
            VALUES (?, '18-21', 'Undergraduate / College', 'Student', 'Maharashtra', 'Pune', ?, 'Entering College', 'balanced', ?)
            """,
            (
                demo_id,
                json.dumps(["financial-intelligence", "education-college-life", "career-professional-life"]),
                now,
            ),
        )
        conn.execute(
            "INSERT INTO memberships (user_id, plan_code, status, updated_at) VALUES (?, 'free', 'active', ?)",
            (demo_id, now),
        )


def rebuild_search_index(conn: sqlite3.Connection) -> None:
    """Rebuild FTS5 search index from published lessons, situation guides, and pillars."""
    conn.execute("DELETE FROM search_index;")

    lessons = conn.execute(
        """
        SELECT l.*, p.title AS pillar_title
        FROM lessons l
        JOIN pillars p ON p.id = l.pillar_id
        WHERE l.is_published = 1
        """
    ).fetchall()
    for row in lessons:
        body = " ".join(
            filter(
                None,
                [
                    row["subtitle"],
                    row["summary"],
                    row["explanation"],
                    row["why_it_matters"],
                    row["indian_example"],
                    row["practical_application"],
                    row["key_points_json"],
                    row["common_mistakes_json"],
                    row["procedure_steps_json"],
                    row["book_meta_json"],
                ],
            )
        )
        tags = " ".join(json.loads(row["tags_json"] or "[]"))
        conn.execute(
            """
            INSERT INTO search_index (item_type, item_id, slug, pillar_title, title, body, tags)
            VALUES ('lesson', ?, ?, ?, ?, ?, ?)
            """,
            (row["id"], row["slug"], row["pillar_title"], row["title"], body, tags),
        )

    guides = conn.execute("SELECT * FROM situation_guides WHERE is_published = 1").fetchall()
    for row in guides:
        body = " ".join(
            filter(
                None,
                [
                    row["subtitle"],
                    row["what_is_happening"],
                    row["understand_first"],
                    row["what_to_do"],
                    row["steps_json"],
                    row["required_docs_json"],
                ],
            )
        )
        conn.execute(
            """
            INSERT INTO search_index (item_type, item_id, slug, pillar_title, title, body, tags)
            VALUES ('guide', ?, ?, ?, ?, ?, ?)
            """,
            (row["id"], row["slug"], row["category_tag"], row["title"], body, row["category_tag"]),
        )


def touch_user_streak(conn: sqlite3.Connection, user_id: int) -> None:
    row = conn.execute(
        "SELECT last_active_date, streak_days FROM users WHERE id = ?", (user_id,)
    ).fetchone()
    if not row:
        return
    today = today_ist_str()
    last = row["last_active_date"]
    streak = int(row["streak_days"] or 0)
    if last == today:
        return
    yesterday = (datetime.now(IST).date() - timedelta(days=1)).isoformat()
    if last == yesterday:
        streak += 1
    else:
        streak = 1
    conn.execute(
        "UPDATE users SET last_active_date = ?, streak_days = ? WHERE id = ?",
        (today, streak, user_id),
    )


def search_content(conn: sqlite3.Connection, query: str, format_filter: str = "", limit: int = 24) -> Dict[str, Any]:
    """Perform ranked FTS5 search with safe LIKE fallback."""
    cleaned = (query or "").strip()
    if not cleaned:
        return {"lessons": [], "guides": [], "topics": []}

    # Build safe FTS5 tokens
    tokens = ["".join(ch for ch in t if ch.isalnum()) for t in cleaned.split()]
    tokens = [t for t in tokens if len(t) >= 2]

    matched_lesson_ids: List[int] = []
    matched_guide_ids: List[int] = []

    if tokens:
        fts_expr = " OR ".join(f"{t}*" for t in tokens[:8])
        try:
            rows = conn.execute(
                """
                SELECT item_type, item_id, bm25(search_index, 0.0, 0.0, 0.0, 1.0, 6.0, 1.5, 3.0) AS rank
                FROM search_index
                WHERE search_index MATCH ?
                ORDER BY rank
                LIMIT ?
                """,
                (fts_expr, limit * 2),
            ).fetchall()
            for r in rows:
                if r["item_type"] == "lesson":
                    matched_lesson_ids.append(r["item_id"])
                elif r["item_type"] == "guide":
                    matched_guide_ids.append(r["item_id"])
        except sqlite3.Error:
            pass

    lessons: List[Dict[str, Any]] = []
    if matched_lesson_ids:
        placeholders = ",".join("?" for _ in matched_lesson_ids)
        sql = f"""
            SELECT l.id, l.slug, l.title, l.subtitle, l.format, l.difficulty, l.read_minutes,
                   l.summary, l.verified_date, p.slug AS pillar_slug, p.number AS pillar_number, p.title AS pillar_title
            FROM lessons l
            JOIN pillars p ON p.id = l.pillar_id
            WHERE l.is_published = 1 AND l.id IN ({placeholders})
        """
        params: List[Any] = list(matched_lesson_ids)
        if format_filter:
            sql += " AND l.format = ?"
            params.append(format_filter)
        rows = conn.execute(sql, params).fetchall()
        order_map = {lid: i for i, lid in enumerate(matched_lesson_ids)}
        lessons = [dict(r) for r in sorted(rows, key=lambda x: order_map.get(x["id"], 999))]
    else:
        like_pat = f"%{cleaned}%"
        sql = """
            SELECT l.id, l.slug, l.title, l.subtitle, l.format, l.difficulty, l.read_minutes,
                   l.summary, l.verified_date, p.slug AS pillar_slug, p.number AS pillar_number, p.title AS pillar_title
            FROM lessons l
            JOIN pillars p ON p.id = l.pillar_id
            WHERE l.is_published = 1 AND (l.title LIKE ? OR l.summary LIKE ? OR l.explanation LIKE ? OR l.tags_json LIKE ?)
        """
        params = [like_pat, like_pat, like_pat, like_pat]
        if format_filter:
            sql += " AND l.format = ?"
            params.append(format_filter)
        sql += " LIMIT ?"
        params.append(limit)
        lessons = [dict(r) for r in conn.execute(sql, params).fetchall()]

    guides: List[Dict[str, Any]] = []
    if matched_guide_ids:
        placeholders = ",".join("?" for _ in matched_guide_ids)
        rows = conn.execute(
            f"""
            SELECT id, slug, title, subtitle, category_tag, verified_date
            FROM situation_guides
            WHERE is_published = 1 AND id IN ({placeholders})
            """,
            matched_guide_ids,
        ).fetchall()
        order_map = {gid: i for i, gid in enumerate(matched_guide_ids)}
        guides = [dict(r) for r in sorted(rows, key=lambda x: order_map.get(x["id"], 999))]
    else:
        like_pat = f"%{cleaned}%"
        rows = conn.execute(
            """
            SELECT id, slug, title, subtitle, category_tag, verified_date
            FROM situation_guides
            WHERE is_published = 1 AND (title LIKE ? OR subtitle LIKE ? OR what_is_happening LIKE ?)
            LIMIT 10
            """,
            (like_pat, like_pat, like_pat),
        ).fetchall()
        guides = [dict(r) for r in rows]

    # Also match syllabus topics across the 17 pillars
    topic_matches: List[Dict[str, Any]] = []
    q_lower = cleaned.lower()
    for p in conn.execute("SELECT slug, number, title, subcategories_json FROM pillars WHERE is_active = 1").fetchall():
        subs = json.loads(p["subcategories_json"] or "[]")
        for sub in subs:
            for topic in sub.get("topics", []):
                if q_lower in topic.lower() or any(tok in topic.lower() for tok in tokens):
                    topic_matches.append(
                        {
                            "topic": topic,
                            "group": sub.get("name", ""),
                            "pillar_slug": p["slug"],
                            "pillar_number": p["number"],
                            "pillar_title": p["title"],
                        }
                    )
                    if len(topic_matches) >= 12:
                        break
            if len(topic_matches) >= 12:
                break

    return {"lessons": lessons[:limit], "guides": guides[:10], "topics": topic_matches}
