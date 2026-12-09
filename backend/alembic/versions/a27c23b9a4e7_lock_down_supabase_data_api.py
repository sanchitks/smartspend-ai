"""lock tables away from Supabase's public Data API

Supabase publishes the `public` schema through its REST/GraphQL Data API, and by default grants the `anon` and
`authenticated` roles access to new tables there. SmartSpend never uses that API: only the backend connects, as the
table owner. So on Supabase this revokes those grants (now and for future tables) and turns on row-level security
with no policies, which denies the API roles even if a grant comes back. Elsewhere (Neon, plain PostgreSQL, SQLite)
these roles don't exist and nothing happens.

Revision ID: a27c23b9a4e7
Revises: 1d41c5b09fa5
Create Date: 2026-12-09 20:00:00

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "a27c23b9a4e7"
down_revision: Union[str, Sequence[str], None] = "1d41c5b09fa5"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

API_ROLES = ("anon", "authenticated")


def _api_roles(bind) -> list[str]:
    if bind.dialect.name != "postgresql":
        return []
    rows = bind.execute(sa.text("SELECT rolname FROM pg_roles WHERE rolname = ANY(:names)"), {"names": list(API_ROLES)})
    return [r[0] for r in rows]


def upgrade() -> None:
    bind = op.get_bind()
    roles = _api_roles(bind)
    if not roles:
        return
    who = ", ".join(roles)
    tables = bind.execute(sa.text("SELECT tablename FROM pg_tables WHERE schemaname = 'public'")).scalars().all()
    for table in tables:
        op.execute(f'ALTER TABLE public."{table}" ENABLE ROW LEVEL SECURITY')
    op.execute(f"REVOKE ALL ON ALL TABLES IN SCHEMA public FROM {who}")
    op.execute(f"REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM {who}")
    op.execute(f"ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM {who}")
    op.execute(f"ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON SEQUENCES FROM {who}")


def downgrade() -> None:
    # Deliberately not re-opening the tables to the public API.
    pass
