"""
JPass Studio - SQLite persistence layer.

Everything stays on this machine. Tables:
  * analysis_history   - strength metrics only (never plaintext passwords)
  * saved_passwords    - AES-GCM ciphertext produced in the browser
  * vault_meta         - KDF salt / iterations / verifier for the encrypted vault
  * breached_passwords - common breached passwords used by the analyzer
  * keyboard_sequences - keyboard walk patterns used by the analyzer

Standard library only (sqlite3). No third-party dependencies.
"""

from __future__ import annotations

import sqlite3
from contextlib import contextmanager
from datetime import datetime, timezone
from pathlib import Path

DB_PATH = Path(__file__).resolve().parent / "jpass.db"

SEED_BREACHED_PASSWORDS = [
    "123456", "password", "123456789", "12345", "qwerty", "12345678", "111111", "1234567",
    "dragon", "123123", "baseball", "football", "monkey", "letmein", "shadow", "master",
    "666666", "superman", "trustno1", "1234", "welcome", "batman", "princess", "solo",
    "mustang", "admin", "pass123", "admin123", "iloveyou", "sunshine", "access", "freedom",
    "hello", "secret", "hunter2", "orange", "starwars", "killer", "test", "login", "server",
    "testing", "apple", "jordan", "michael", "charlie", "robert", "matrix", "computer",
]

SEED_KEYBOARD_SEQUENCES = [
    "qwerty", "asdfgh", "zxcvbn", "qwertz", "azerty",
    "123456", "234567", "345678", "456789", "567890",
    "abcdef", "bcdefg", "cdefgh", "defghi", "efghij",
    "poiuyt", "lkjhgf", "mnbvcx", "654321", "fedcba",
]

SCHEMA = """
PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS analysis_history (
    id                 INTEGER PRIMARY KEY AUTOINCREMENT,
    created_at         TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    masked_password    TEXT NOT NULL DEFAULT '',
    length             INTEGER NOT NULL DEFAULT 0,
    score              INTEGER NOT NULL DEFAULT 0,
    label              TEXT NOT NULL DEFAULT '',
    entropy            REAL NOT NULL DEFAULT 0,
    pool_size          INTEGER NOT NULL DEFAULT 0,
    has_lower          INTEGER NOT NULL DEFAULT 0,
    has_upper          INTEGER NOT NULL DEFAULT 0,
    has_digit          INTEGER NOT NULL DEFAULT 0,
    has_symbol         INTEGER NOT NULL DEFAULT 0,
    has_repeat         INTEGER NOT NULL DEFAULT 0,
    has_sequence       INTEGER NOT NULL DEFAULT 0,
    in_dictionary      INTEGER NOT NULL DEFAULT 0,
    crack_online       TEXT NOT NULL DEFAULT '',
    crack_online_fast  TEXT NOT NULL DEFAULT '',
    crack_offline_gpu  TEXT NOT NULL DEFAULT '',
    crack_nation_state TEXT NOT NULL DEFAULT '',
    count_lower        INTEGER NOT NULL DEFAULT 0,
    count_upper        INTEGER NOT NULL DEFAULT 0,
    count_digit        INTEGER NOT NULL DEFAULT 0,
    count_symbol       INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_analysis_created ON analysis_history(created_at DESC);

CREATE TABLE IF NOT EXISTS vault_meta (
    key   TEXT PRIMARY KEY,
    value TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS saved_passwords (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    title      TEXT NOT NULL DEFAULT 'Untitled',
    iv         TEXT NOT NULL,
    ciphertext TEXT NOT NULL,
    score      INTEGER NOT NULL DEFAULT 0,
    label      TEXT NOT NULL DEFAULT '',
    length     INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_saved_created ON saved_passwords(created_at DESC);

CREATE TABLE IF NOT EXISTS breached_passwords (
    id        INTEGER PRIMARY KEY AUTOINCREMENT,
    password  TEXT NOT NULL UNIQUE COLLATE NOCASE,
    source    TEXT NOT NULL DEFAULT 'seed',
    added_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS keyboard_sequences (
    id        INTEGER PRIMARY KEY AUTOINCREMENT,
    sequence  TEXT NOT NULL UNIQUE COLLATE NOCASE,
    source    TEXT NOT NULL DEFAULT 'seed',
    added_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
"""

ANALYSIS_COLUMNS = (
    "masked_password", "length", "score", "label", "entropy", "pool_size",
    "has_lower", "has_upper", "has_digit", "has_symbol", "has_repeat",
    "has_sequence", "in_dictionary", "crack_online", "crack_online_fast",
    "crack_offline_gpu", "crack_nation_state",
    "count_lower", "count_upper", "count_digit", "count_symbol",
)

ANALYSIS_BOOL_COLUMNS = (
    "has_lower", "has_upper", "has_digit", "has_symbol",
    "has_repeat", "has_sequence", "in_dictionary",
)

VAULT_COLUMNS = ("title", "iv", "ciphertext", "score", "label", "length")


def utc_now() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="milliseconds")


def connect() -> sqlite3.Connection:
    conn = sqlite3.connect(DB_PATH, timeout=10)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    conn.execute("PRAGMA busy_timeout = 5000")
    return conn


@contextmanager
def db():
    conn = connect()
    try:
        yield conn
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def init_db() -> Path:
    """Create tables and seed the dictionary. Safe to call repeatedly."""
    DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    with db() as conn:
        conn.executescript(SCHEMA)
        conn.executemany(
            "INSERT OR IGNORE INTO breached_passwords(password, source) VALUES (?, 'seed')",
            [(p,) for p in SEED_BREACHED_PASSWORDS],
        )
        conn.executemany(
            "INSERT OR IGNORE INTO keyboard_sequences(sequence, source) VALUES (?, 'seed')",
            [(s,) for s in SEED_KEYBOARD_SEQUENCES],
        )
    return DB_PATH


# ---------------------------------------------------------------------------
# Analysis history
# ---------------------------------------------------------------------------

def save_analysis(payload: dict) -> int:
    values = {}
    for column in ANALYSIS_COLUMNS:
        value = payload.get(column)
        if column in ANALYSIS_BOOL_COLUMNS:
            value = int(bool(value))
        elif column in ("length", "score", "pool_size", "count_lower", "count_upper",
                        "count_digit", "count_symbol"):
            value = int(value or 0)
        elif column == "entropy":
            value = float(value or 0)
        else:
            value = str(value or "")
        values[column] = value

    columns = ", ".join(ANALYSIS_COLUMNS)
    placeholders = ", ".join("?" for _ in ANALYSIS_COLUMNS)
    with db() as conn:
        cursor = conn.execute(
            f"INSERT INTO analysis_history ({columns}) VALUES ({placeholders})",
            [values[c] for c in ANALYSIS_COLUMNS],
        )
        return cursor.lastrowid


def list_analysis(limit: int = 50) -> list[dict]:
    limit = max(1, min(int(limit or 50), 500))
    with db() as conn:
        rows = conn.execute(
            "SELECT * FROM analysis_history ORDER BY id DESC LIMIT ?", (limit,)
        ).fetchall()
    return [dict(row) for row in rows]


def delete_analysis(record_id: int | None = None) -> int:
    with db() as conn:
        if record_id is None:
            cursor = conn.execute("DELETE FROM analysis_history")
        else:
            cursor = conn.execute("DELETE FROM analysis_history WHERE id = ?", (int(record_id),))
        return cursor.rowcount


# ---------------------------------------------------------------------------
# Encrypted password vault
# ---------------------------------------------------------------------------

def get_vault_meta() -> dict:
    with db() as conn:
        rows = conn.execute("SELECT key, value FROM vault_meta").fetchall()
    meta = {row["key"]: row["value"] for row in rows}
    meta["initialized"] = bool(meta.get("salt"))
    return meta


def init_vault(meta: dict) -> bool:
    """Set the KDF parameters once. Returns False if the vault already exists."""
    with db() as conn:
        if conn.execute("SELECT 1 FROM vault_meta WHERE key = 'salt'").fetchone():
            return False
        for key, value in meta.items():
            if key in ("salt", "iterations", "verifier_iv", "verifier_ciphertext"):
                conn.execute(
                    "INSERT OR REPLACE INTO vault_meta(key, value) VALUES (?, ?)",
                    (key, str(value)),
                )
    return True


def list_vault_items() -> list[dict]:
    with db() as conn:
        rows = conn.execute(
            "SELECT * FROM saved_passwords ORDER BY id DESC"
        ).fetchall()
    return [dict(row) for row in rows]


def save_vault_item(payload: dict) -> int:
    values = {}
    for column in VAULT_COLUMNS:
        value = payload.get(column)
        if column in ("score", "length"):
            value = int(value or 0)
        else:
            value = str(value or "")
        values[column] = value

    if not values["iv"] or not values["ciphertext"]:
        raise ValueError("iv and ciphertext are required")

    columns = ", ".join(VAULT_COLUMNS)
    placeholders = ", ".join("?" for _ in VAULT_COLUMNS)
    with db() as conn:
        cursor = conn.execute(
            f"INSERT INTO saved_passwords ({columns}) VALUES ({placeholders})",
            [values[c] for c in VAULT_COLUMNS],
        )
        return cursor.lastrowid


def delete_vault_item(item_id: int | None = None) -> int:
    with db() as conn:
        if item_id is None:
            cursor = conn.execute("DELETE FROM saved_passwords")
        else:
            cursor = conn.execute("DELETE FROM saved_passwords WHERE id = ?", (int(item_id),))
        return cursor.rowcount


# ---------------------------------------------------------------------------
# Dictionary
# ---------------------------------------------------------------------------

def list_dictionary() -> dict:
    with db() as conn:
        breached = conn.execute(
            "SELECT password FROM breached_passwords ORDER BY id"
        ).fetchall()
        sequences = conn.execute(
            "SELECT sequence FROM keyboard_sequences ORDER BY id"
        ).fetchall()
    return {
        "breached_passwords": [row["password"] for row in breached],
        "keyboard_sequences": [row["sequence"] for row in sequences],
    }


def add_dictionary_entry(kind: str, value: str) -> bool:
    tables = {
        "breached": ("breached_passwords", "password"),
        "sequence": ("keyboard_sequences", "sequence"),
    }
    if kind not in tables:
        raise ValueError(f"unknown dictionary kind: {kind}")
    table, column = tables[kind]
    value = str(value or "").strip()
    if not value:
        raise ValueError("value is required")

    with db() as conn:
        cursor = conn.execute(
            f"INSERT OR IGNORE INTO {table}({column}, source) VALUES (?, 'manual')",
            (value,),
        )
        return cursor.rowcount > 0


def get_stats() -> dict:
    with db() as conn:
        counts = {}
        for key, table in (
            ("analyses", "analysis_history"),
            ("saved_passwords", "saved_passwords"),
            ("breached_passwords", "breached_passwords"),
            ("keyboard_sequences", "keyboard_sequences"),
        ):
            counts[key] = conn.execute(f"SELECT COUNT(*) FROM {table}").fetchone()[0]
    counts["database"] = str(DB_PATH)
    counts["generated_at"] = utc_now()
    return counts


if __name__ == "__main__":
    path = init_db()
    print(f"JPass Studio database ready: {path}")
