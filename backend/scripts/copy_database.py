"""Copy every SmartSpend record from one PostgreSQL database to another (for example Neon -> Supabase).

Run from the backend folder:  .venv\\Scripts\\python scripts\\copy_database.py

- Both connection strings are typed into hidden prompts: they are never printed, logged or saved.
- The target gets the current schema (Alembic migrations) first, and must have no SmartSpend rows yet.
- Everything is copied in one transaction: if anything fails, the target is left without copied rows.
- The source is only read, never changed.
- Afterwards the row counts of every table are compared, and the ID counters are moved past the copied IDs.
"""
from __future__ import annotations

import os
import sys
from getpass import getpass
from pathlib import Path

BACKEND = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(BACKEND))


def normalise(url: str) -> str:
    url = url.strip().strip('"').strip("'")
    for prefix in ("postgres://", "postgresql://"):
        if url.startswith(prefix):
            return "postgresql+psycopg://" + url[len(prefix):]
    if not url.startswith("postgresql+psycopg://"):
        sys.exit("That doesn't look like a PostgreSQL connection string (it should start with postgresql://).")
    return url


def main() -> None:
    print("SmartSpend database copy. Paste each connection string and press Enter (nothing will show).")
    source_url = normalise(getpass("FROM (current database, e.g. Neon): "))
    target_url = normalise(getpass("TO   (new database, e.g. Supabase):  "))
    if source_url == target_url:
        sys.exit("The two connection strings are the same; nothing to do.")

    # The app settings, Alembic and the models read DATABASE_URL, so point them at the target before importing.
    os.environ["DATABASE_URL"] = target_url
    from alembic import command
    from alembic.config import Config
    from sqlalchemy import func, select, text

    from app import models  # noqa: F401  (registers every table on Base.metadata)
    from app.database import Base, make_engine

    source = make_engine(source_url)
    target = make_engine(target_url)

    print("\n1/4 Checking both databases...")
    with source.connect() as s:
        source_rev = s.execute(text("SELECT version_num FROM alembic_version")).scalar_one()
    print(f"    source schema version: {source_rev}")

    print("2/4 Creating the tables on the target...")
    cfg = Config(str(BACKEND / "alembic.ini"))
    cfg.set_main_option("script_location", str(BACKEND / "alembic"))
    command.upgrade(cfg, "head")
    with target.connect() as t:
        target_rev = t.execute(text("SELECT version_num FROM alembic_version")).scalar_one()
    if target_rev != source_rev:
        sys.exit(f"Schema versions differ (source {source_rev}, target {target_rev}). Redeploy the API first so the "
                 "source is on the latest migration, then run this again.")

    tables = Base.metadata.sorted_tables  # parents before children, so foreign keys are always satisfied
    with target.connect() as t:
        filled = [tb.name for tb in tables if t.execute(select(func.count()).select_from(tb)).scalar_one()]
    if filled:
        sys.exit(f"The target already has data in: {', '.join(filled)}. Use an empty database.")

    print("3/4 Copying...")
    counts: dict[str, int] = {}
    with source.connect() as s, target.begin() as t:
        for table in tables:
            copied = 0
            result = s.execution_options(stream_results=True).execute(select(table))
            for batch in result.mappings().partitions(1000):
                t.execute(table.insert(), [dict(row) for row in batch])
                copied += len(batch)
            counts[table.name] = copied
            print(f"    {table.name}: {copied}")
        # Integer IDs: move each counter past the highest copied ID so new rows don't collide.
        for table in tables if t.dialect.name == "postgresql" else []:
            id_col = table.c.get("id")
            if id_col is None or not str(id_col.type).upper().startswith("INTEGER"):
                continue
            t.execute(text(
                f"SELECT setval(pg_get_serial_sequence('{table.name}', 'id'), "
                f"COALESCE((SELECT MAX(id) FROM {table.name}), 0) + 1, false)"
            ))

    print("4/4 Checking row counts...")
    problems = []
    with source.connect() as s, target.connect() as t:
        for table in tables:
            a = s.execute(select(func.count()).select_from(table)).scalar_one()
            b = t.execute(select(func.count()).select_from(table)).scalar_one()
            if a != b:
                problems.append(f"{table.name}: source {a}, target {b}")
    if problems:
        sys.exit("Counts don't match (new rows may have arrived during the copy):\n  " + "\n  ".join(problems))
    print(f"\nDone: {sum(counts.values())} rows in {len(counts)} tables copied and checked.")
    print("Next: set DATABASE_URL on Render to the new connection string and redeploy.")


if __name__ == "__main__":
    main()
