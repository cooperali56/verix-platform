"""Create the append-only unified audit log."""

from uuid import UUID

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects.postgresql import JSONB

revision = "0006_audit"
down_revision = "0005_system_configuration"
branch_labels = None
depends_on = None

CODES = ("audit:read", "audit:export")


def upgrade() -> None:
    op.create_table(
        "audit_events",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column("actor_id", sa.Uuid(), index=True),
        sa.Column("action", sa.String(64), nullable=False, index=True),
        sa.Column("module", sa.String(32), nullable=False, index=True),
        sa.Column("category", sa.String(16), nullable=False, index=True),
        sa.Column("resource", sa.String(32), nullable=False),
        sa.Column("resource_id", sa.String(128)),
        sa.Column("occurred_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("outcome", sa.String(16), nullable=False, index=True),
        sa.Column("request_id", sa.Uuid(), nullable=False, index=True),
        sa.Column("source_ip", sa.String(45)),
        sa.Column("status_code", sa.Integer()),
        sa.Column("before", JSONB(), nullable=False),
        sa.Column("after", JSONB(), nullable=False),
    )
    op.create_index("ix_audit_events_time_id", "audit_events", ["occurred_at", "id"])
    op.execute("""
        CREATE FUNCTION prevent_audit_mutation() RETURNS trigger LANGUAGE plpgsql AS $$
        BEGIN
            RAISE EXCEPTION 'Audit events are append-only';
        END;
        $$
    """)
    op.execute("""
        CREATE TRIGGER audit_events_append_only
        BEFORE UPDATE OR DELETE OR TRUNCATE ON audit_events
        FOR EACH STATEMENT EXECUTE FUNCTION prevent_audit_mutation()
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
    grants = sa.table("identity_role_permissions", sa.column("permission_code", sa.String(64)))
    permissions = sa.table("identity_permissions", sa.column("code", sa.String(64)))
    op.execute(grants.delete().where(grants.c.permission_code.in_(CODES)))
    op.execute(permissions.delete().where(permissions.c.code.in_(CODES)))
    op.drop_table("audit_events")
    op.execute("DROP FUNCTION prevent_audit_mutation()")
