"""
Non-destructive migration utility: copies existing SQLite data from storage/tmcliper.db
into a target PostgreSQL database (e.g., Supabase Free PostgreSQL).

Usage:
    set TARGET_DATABASE_URL=postgresql://postgres:<password>@db.<ref>.supabase.co:5432/postgres?sslmode=require
    python backend/scripts/migrate_sqlite_to_postgres.py
"""
import os
import sys
from pathlib import Path
from sqlalchemy import create_engine, MetaData, Table, select, text

BASE_DIR = Path(__file__).resolve().parent.parent.parent
sys.path.insert(0, str(BASE_DIR))

from backend.config import STORAGE_DIR
from backend.database.session import Base
from backend.database import models  # noqa: F401 - registers all SQLAlchemy tables

SQLITE_PATH = STORAGE_DIR / "tmcliper.db"


def normalize_pg_url(url: str) -> str:
    url = (url or "").strip()
    if url.startswith("postgres://"):
        url = "postgresql://" + url[len("postgres://"):]
    return url


def migrate():
    target_url = normalize_pg_url(os.getenv("TARGET_DATABASE_URL") or os.getenv("DATABASE_URL") or "")
    if not target_url or "sqlite" in target_url:
        raise SystemExit("Set TARGET_DATABASE_URL to your Supabase PostgreSQL URI before running.")

    if not SQLITE_PATH.exists():
        raise SystemExit(f"SQLite file not found at {SQLITE_PATH}")

    src_engine = create_engine(f"sqlite:///{SQLITE_PATH}")
    dst_engine = create_engine(target_url, pool_pre_ping=True)

    # Create all tables non-destructively in target PostgreSQL
    Base.metadata.create_all(bind=dst_engine)

    src_meta = MetaData()
    src_meta.reflect(bind=src_engine)

    # Respect foreign key insertion order
    ordered_tables = [
        "anonymous_sessions",
        "users",
        "projects",
        "video_metadata",
        "analysis_jobs",
        "transcripts",
        "detection_events",
        "clips",
        "comments",
        "export_jobs",
        "connected_accounts",
        "publishing_jobs",
    ]

    with src_engine.connect() as src_conn, dst_engine.begin() as dst_conn:
        for table_name in ordered_tables:
            if table_name not in src_meta.tables:
                continue
            src_tbl = src_meta.tables[table_name]
            dst_tbl = Table(table_name, MetaData(), autoload_with=dst_engine)
            dst_cols = {c.name for c in dst_tbl.columns}

            rows = src_conn.execute(select(src_tbl)).mappings().all()
            if not rows:
                print(f"[skip] {table_name}: 0 rows")
                continue

            existing_ids = set()
            if "id" in dst_cols:
                existing_ids = {
                    r[0] for r in dst_conn.execute(text(f'SELECT id FROM "{table_name}"')).fetchall()
                }

            inserted = 0
            for row in rows:
                if "id" in row and row["id"] in existing_ids:
                    continue
                payload = {k: v for k, v in row.items() if k in dst_cols}
                dst_conn.execute(dst_tbl.insert().values(**payload))
                inserted += 1
            print(f"[ok]   {table_name}: copied {inserted} new row(s) (skipped {len(rows) - inserted} existing)")

    print("Migration finished safely without modifying SQLite.")


if __name__ == "__main__":
    migrate()
