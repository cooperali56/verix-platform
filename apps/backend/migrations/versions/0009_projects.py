"""Introduce owner-scoped projects with a permanent business number namespace."""

from uuid import UUID

import sqlalchemy as sa
from alembic import op

revision = "0009_projects"
down_revision = "0008_business_ids"
branch_labels = None
depends_on = None

CODES = ("project:read", "project:create")


def upgrade() -> None:
    op.create_table(
        "projects",
        sa.Column("id", sa.Uuid(), server_default=sa.text("pg_catalog.uuidv7()"), nullable=False),
        sa.Column("business_number", sa.String(23), nullable=False),
        sa.Column("owner_id", sa.Uuid(), nullable=False),
        sa.Column("name", sa.String(120), nullable=False),
        sa.Column("description", sa.String(1000), nullable=True),
        sa.Column(
            "created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False
        ),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("business_number"),
    )
    op.create_index("ix_projects_owner_created", "projects", ["owner_id", "created_at", "id"])
    op.create_index("ix_projects_created", "projects", ["created_at", "id"])
    op.execute("CREATE SEQUENCE public.projects_business_number_seq AS bigint NO CYCLE")
    op.execute(
        "ALTER SEQUENCE public.projects_business_number_seq "
        "OWNED BY public.projects.business_number"
    )
    op.execute("""
        CREATE TRIGGER verix_business_number
        BEFORE INSERT OR UPDATE OF business_number ON public.projects
        FOR EACH ROW EXECUTE FUNCTION public.verix_assign_business_number(
            'PRJ', 'public.projects_business_number_seq'
        )
    """)
    permissions = sa.table("identity_permissions", sa.column("code", sa.String(64)))
    grants = sa.table(
        "identity_role_permissions",
        sa.column("role_id", sa.Uuid()),
        sa.column("permission_code", sa.String(64)),
    )
    op.bulk_insert(permissions, [{"code": code} for code in CODES])
    op.bulk_insert(grants, [{"role_id": UUID(int=1), "permission_code": code} for code in CODES])


def downgrade() -> None:
    # Dropping an allocated namespace would allow issued numbers to be reused.
    raise RuntimeError("Business number allocation is forward-only")
