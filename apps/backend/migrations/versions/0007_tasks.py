"""Store asynchronous tasks and authorize bounded audit retention."""

from uuid import UUID

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects.postgresql import JSONB

revision = "0007_tasks"
down_revision = "0006_audit"
branch_labels = None
depends_on = None

CODES = ("task:read", "task:submit", "task:cancel", "task:retry", "task:schedule")
SCHEDULES = {
    "maintenance.sessions": 86400,
    "maintenance.password_resets": 3600,
    "maintenance.audit_retention": 86400,
    "maintenance.health": 300,
}


def upgrade() -> None:
    timestamp = sa.DateTime(timezone=True)
    schedules = op.create_table(
        "task_schedules",
        sa.Column("kind", sa.String(64), primary_key=True),
        sa.Column("enabled", sa.Boolean, nullable=False),
        sa.Column("interval_seconds", sa.Integer, nullable=False),
        sa.Column("version", sa.Integer, nullable=False),
        sa.Column("next_run_at", timestamp),
        sa.Column("updated_at", timestamp, nullable=False),
        sa.CheckConstraint("interval_seconds BETWEEN 60 AND 2592000", name="interval_range"),
    )
    op.execute(
        schedules.insert().values(
            [
                {
                    "kind": kind,
                    "enabled": False,
                    "interval_seconds": interval,
                    "version": 1,
                    "updated_at": sa.func.now(),
                }
                for kind, interval in SCHEDULES.items()
            ]
        )
    )
    op.create_table(
        "task_runs",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column("kind", sa.String(64), nullable=False),
        sa.Column("queue", sa.String(32), nullable=False),
        sa.Column("status", sa.String(20), nullable=False),
        sa.Column("progress", sa.Integer, nullable=False),
        sa.Column("created_at", timestamp, nullable=False),
        sa.Column("updated_at", timestamp, nullable=False, index=True),
        sa.Column("actor_id", sa.Uuid()),
        sa.Column("schedule_kind", sa.String(64), sa.ForeignKey("task_schedules.kind")),
        sa.Column("error_code", sa.String(40)),
        sa.Column("result", JSONB()),
        sa.Column("attempt_count", sa.Integer, nullable=False),
        sa.Column("retry_baseline", sa.Integer, nullable=False),
        sa.Column("cancel_requested_at", timestamp),
        sa.Column("idempotency_key", sa.Uuid()),
        sa.Column("available_at", timestamp, nullable=False),
        sa.Column("dispatch_after", timestamp, nullable=False),
        sa.Column("lease_until", timestamp),
        sa.UniqueConstraint("actor_id", "idempotency_key"),
        sa.CheckConstraint("progress BETWEEN 0 AND 100", name="progress_range"),
        sa.CheckConstraint(
            "status IN ('queued', 'running', 'cancel_requested', 'succeeded', 'failed', "
            "'cancelled', 'timed_out')",
            name="valid_status",
        ),
    )
    op.create_index(
        "ix_task_runs_dispatch", "task_runs", ["status", "dispatch_after", "available_at"]
    )
    op.create_index("ix_task_runs_schedule", "task_runs", ["schedule_kind", "created_at"])
    op.create_index("ix_task_runs_lease", "task_runs", ["status", "lease_until"])
    op.create_index("ix_task_runs_created", "task_runs", ["created_at", "id"])
    op.create_table(
        "task_attempts",
        sa.Column("task_id", sa.Uuid(), sa.ForeignKey("task_runs.id"), primary_key=True),
        sa.Column("number", sa.Integer, primary_key=True),
        sa.Column("status", sa.String(20), nullable=False),
        sa.Column("started_at", timestamp, nullable=False),
        sa.Column("finished_at", timestamp),
        sa.Column("error_code", sa.String(40)),
    )
    op.create_index(
        "ix_identity_users_reset_expiration",
        "identity_users",
        ["reset_expires_at"],
        postgresql_where=sa.text("reset_digest IS NOT NULL"),
    )
    op.execute("""
        CREATE FUNCTION public.verix_purge_audit_batch() RETURNS integer
        LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, pg_temp AS $$
        DECLARE removed integer;
        BEGIN
            PERFORM set_config('verix.audit_retention', 'on', true);
            DELETE FROM public.audit_events
            WHERE id IN (
                SELECT id FROM public.audit_events
                WHERE occurred_at < statement_timestamp() - interval '4320 hours'
                ORDER BY occurred_at, id LIMIT 200 FOR UPDATE
            );
            GET DIAGNOSTICS removed = ROW_COUNT;
            PERFORM set_config('verix.audit_retention', 'off', true);
            RETURN removed;
        END;
        $$
    """)
    op.execute("REVOKE ALL ON FUNCTION public.verix_purge_audit_batch() FROM PUBLIC")
    op.execute("""
        CREATE OR REPLACE FUNCTION public.prevent_audit_mutation() RETURNS trigger
        LANGUAGE plpgsql SET search_path = pg_catalog, pg_temp AS $$
        BEGIN
            IF TG_OP = 'DELETE'
               AND current_setting('verix.audit_retention', true) = 'on'
               AND current_user = (
                   SELECT pg_get_userbyid(relowner) FROM pg_class WHERE oid = TG_RELID
               )
            THEN
                RETURN NULL;
            END IF;
            RAISE EXCEPTION 'Audit events are append-only';
        END;
        $$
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
    op.execute("""
        CREATE OR REPLACE FUNCTION public.prevent_audit_mutation() RETURNS trigger
        LANGUAGE plpgsql AS $$
        BEGIN
            RAISE EXCEPTION 'Audit events are append-only';
        END;
        $$
    """)
    op.execute("DROP FUNCTION public.verix_purge_audit_batch()")
    grants = sa.table("identity_role_permissions", sa.column("permission_code", sa.String(64)))
    permissions = sa.table("identity_permissions", sa.column("code", sa.String(64)))
    op.execute(grants.delete().where(grants.c.permission_code.in_(CODES)))
    op.execute(permissions.delete().where(permissions.c.code.in_(CODES)))
    op.drop_index("ix_identity_users_reset_expiration", table_name="identity_users")
    op.drop_table("task_attempts")
    op.drop_table("task_runs")
    op.drop_table("task_schedules")
