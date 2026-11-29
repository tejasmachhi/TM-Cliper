import os
from sqlalchemy import create_engine, text
from sqlalchemy.orm import sessionmaker, declarative_base

try:
    from backend.config import BASE_DIR, STORAGE_DIR, PROJECTS_DIR, SESSIONS_DIR, DATABASE_URL
except ImportError:
    from config import BASE_DIR, STORAGE_DIR, PROJECTS_DIR, SESSIONS_DIR, DATABASE_URL

engine = create_engine(
    DATABASE_URL,
    connect_args={"check_same_thread": False} if "sqlite" in DATABASE_URL else {},
    pool_pre_ping=True,
)

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def _relax_legacy_userid_notnull(conn, table_name: str):
    """If an existing SQLite table has `user_id NOT NULL`, rebuild it with `user_id` nullable while preserving rows."""
    rows = conn.execute(text(f"PRAGMA table_info({table_name})")).fetchall()
    # row format: (cid, name, type, notnull, dflt_value, pk)
    user_col = next((r for r in rows if r[1] == "user_id"), None)
    if not user_col or user_col[3] == 0:
        return

    tbl_sql_row = conn.execute(
        text("SELECT sql FROM sqlite_master WHERE type='table' AND name=:t"),
        {"t": table_name},
    ).fetchone()
    if not tbl_sql_row or not tbl_sql_row[0]:
        return

    old_sql = tbl_sql_row[0]
    new_sql = old_sql.replace("user_id VARCHAR(50) NOT NULL", "user_id VARCHAR(50)")
    if new_sql == old_sql:
        return

    tmp_name = f"_{table_name}_legacy_tmp"
    col_names = ", ".join(f'"{r[1]}"' for r in rows)
    conn.execute(text("PRAGMA foreign_keys=OFF"))
    conn.execute(text(f'ALTER TABLE "{table_name}" RENAME TO "{tmp_name}"'))
    conn.execute(text(new_sql))
    conn.execute(text(f'INSERT INTO "{table_name}" ({col_names}) SELECT {col_names} FROM "{tmp_name}"'))
    conn.execute(text(f'DROP TABLE "{tmp_name}"'))
    conn.execute(text("PRAGMA foreign_keys=ON"))


def run_safe_migrations():
    """Safely adds new columns and relaxes legacy NOT NULL constraints on existing databases."""
    if "sqlite" not in DATABASE_URL:
        try:
            with engine.begin() as conn:
                conn.execute(text("ALTER TABLE analysis_jobs ADD COLUMN IF NOT EXISTS error_code VARCHAR(64)"))
        except Exception:
            pass
        return

    column_migrations = [
        ("projects", "session_id", "VARCHAR(64)"),
        ("projects", "creation_mode", "VARCHAR(32) DEFAULT 'ai_auto'"),
        ("projects", "settings_json", "TEXT DEFAULT '{}'"),
        ("projects", "source_available", "BOOLEAN DEFAULT 0"),
        ("projects", "source_reason", "TEXT"),
        ("analysis_jobs", "session_id", "VARCHAR(64)"),
        ("analysis_jobs", "cancelled", "BOOLEAN DEFAULT 0"),
        ("analysis_jobs", "error_code", "VARCHAR(64)"),
        ("clips", "session_id", "VARCHAR(64)"),
        ("clips", "resolution", "VARCHAR(32) DEFAULT '1080p'"),
        ("clips", "customization_json", "TEXT DEFAULT '{}'"),
        ("connected_accounts", "session_id", "VARCHAR(64)"),
        ("connected_accounts", "encrypted_access_token", "TEXT"),
        ("connected_accounts", "account_metadata_json", "TEXT DEFAULT '{}'"),
    ]

    with engine.begin() as conn:
        for table, col_name, col_def in column_migrations:
            rows = conn.execute(text(f"PRAGMA table_info({table})")).fetchall()
            existing_cols = {row[1] for row in rows}
            if existing_cols and col_name not in existing_cols:
                conn.execute(text(f"ALTER TABLE {table} ADD COLUMN {col_name} {col_def}"))

        for tbl in ("projects", "clips", "connected_accounts"):
            _relax_legacy_userid_notnull(conn, tbl)
