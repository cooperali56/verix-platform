"""Introduce AI Builder workspaces, messages, builder runs and release plans.

Builder 复用既有资产/能力/运行模型；本迁移只增加工作空间锚点、会话记录、
Builder Run 与发布计划，避免把会话状态塞进瞬时消息。
"""

from typing import Any

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects.postgresql import JSONB

revision = "0015_ai_builder"
down_revision = "0014_ai_network_permission"
branch_labels = None
depends_on = None

BUSINESS_ENTITIES = (
    ("ai_builder_workspaces", "WSP"),
    ("ai_builder_runs", "ABR"),
    ("ai_builder_plans", "ABP"),
)

PERMISSION = "ai:builder:use"
SUPER_ADMIN = sa.text("'00000000-0000-0000-0000-000000000001'::uuid")


def _pk() -> sa.Column[Any]:
    return sa.Column("id", sa.Uuid(), server_default=sa.text("pg_catalog.uuidv7()"), nullable=False)


def upgrade() -> None:
    op.create_table(
        "ai_builder_workspaces",
        _pk(),
        sa.Column("business_number", sa.String(23), nullable=False),
        sa.Column("project_id", sa.Uuid(), nullable=False),
        sa.Column("owner_id", sa.Uuid(), nullable=False),
        sa.Column("name", sa.String(120), nullable=False),
        sa.Column("description", sa.String(500), nullable=True),
        sa.Column("status", sa.String(20), nullable=False, server_default="active"),
        sa.Column("state", JSONB(), nullable=False, server_default=sa.text("'{}'")),
        sa.Column(
            "created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False
        ),
        sa.Column(
            "updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False
        ),
        sa.Column("archived_at", sa.DateTime(timezone=True), nullable=True),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("business_number"),
        sa.UniqueConstraint("owner_id", "name", name="uq_ai_builder_workspaces_owner_name"),
    )
    op.create_index(
        "ix_ai_builder_workspaces_owner",
        "ai_builder_workspaces",
        ["owner_id", "updated_at", "id"],
    )

    op.create_table(
        "ai_builder_workspace_assets",
        _pk(),
        sa.Column("workspace_id", sa.Uuid(), nullable=False),
        sa.Column("asset_id", sa.Uuid(), nullable=False),
        sa.Column("role", sa.String(20), nullable=False, server_default="working"),
        sa.Column(
            "added_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False
        ),
        sa.PrimaryKeyConstraint("id"),
        sa.ForeignKeyConstraint(["workspace_id"], ["ai_builder_workspaces.id"], ondelete="CASCADE"),
        sa.UniqueConstraint("workspace_id", "asset_id", name="uq_ai_builder_workspace_assets"),
    )
    op.create_index(
        "ix_ai_builder_workspace_assets_ws",
        "ai_builder_workspace_assets",
        ["workspace_id", "added_at"],
    )

    op.create_table(
        "ai_builder_messages",
        _pk(),
        sa.Column("workspace_id", sa.Uuid(), nullable=False),
        sa.Column("role", sa.String(20), nullable=False),
        sa.Column("content", sa.String(20000), nullable=False),
        sa.Column("builder_run_id", sa.Uuid(), nullable=True),
        sa.Column("metadata", JSONB(), nullable=False, server_default=sa.text("'{}'")),
        sa.Column(
            "created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False
        ),
        sa.PrimaryKeyConstraint("id"),
        sa.ForeignKeyConstraint(["workspace_id"], ["ai_builder_workspaces.id"], ondelete="CASCADE"),
    )
    op.create_index(
        "ix_ai_builder_messages_ws", "ai_builder_messages", ["workspace_id", "created_at", "id"]
    )

    op.create_table(
        "ai_builder_runs",
        _pk(),
        sa.Column("business_number", sa.String(23), nullable=False),
        sa.Column("workspace_id", sa.Uuid(), nullable=False),
        sa.Column("project_id", sa.Uuid(), nullable=False),
        sa.Column("actor_id", sa.Uuid(), nullable=False),
        sa.Column("status", sa.String(20), nullable=False, server_default="queued"),
        sa.Column("request", sa.String(20000), nullable=False),
        sa.Column("summary", sa.String(8000), nullable=True),
        sa.Column("output", JSONB(), nullable=True),
        sa.Column("error_code", sa.String(40), nullable=True),
        sa.Column("error_message", sa.String(2000), nullable=True),
        sa.Column("usage", JSONB(), nullable=True),
        sa.Column("trace_id", sa.String(64), nullable=True),
        sa.Column("task_run_id", sa.Uuid(), nullable=True),
        sa.Column("debug_run_ids", JSONB(), nullable=False, server_default=sa.text("'[]'")),
        sa.Column(
            "created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False
        ),
        sa.Column(
            "updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False
        ),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("business_number"),
        sa.ForeignKeyConstraint(["workspace_id"], ["ai_builder_workspaces.id"], ondelete="CASCADE"),
    )
    op.create_index(
        "ix_ai_builder_runs_ws", "ai_builder_runs", ["workspace_id", "created_at", "id"]
    )
    op.create_index("ix_ai_builder_runs_status", "ai_builder_runs", ["status", "created_at"])

    op.create_table(
        "ai_builder_plans",
        _pk(),
        sa.Column("business_number", sa.String(23), nullable=False),
        sa.Column("workspace_id", sa.Uuid(), nullable=False),
        sa.Column("project_id", sa.Uuid(), nullable=False),
        sa.Column("capability_id", sa.Uuid(), nullable=False),
        sa.Column("builder_run_id", sa.Uuid(), nullable=True),
        sa.Column("status", sa.String(20), nullable=False, server_default="ready"),
        sa.Column("plan", JSONB(), nullable=False, server_default=sa.text("'{}'")),
        sa.Column("fingerprint", sa.String(64), nullable=False),
        sa.Column(
            "created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False
        ),
        sa.Column("consumed_at", sa.DateTime(timezone=True), nullable=True),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("business_number"),
        sa.ForeignKeyConstraint(["workspace_id"], ["ai_builder_workspaces.id"], ondelete="CASCADE"),
    )
    op.create_index(
        "ix_ai_builder_plans_ws", "ai_builder_plans", ["workspace_id", "created_at", "id"]
    )
    op.create_index("ix_ai_builder_plans_capability", "ai_builder_plans", ["capability_id"])

    # 事件表支持 Builder Run 维度（同一事件协议，不新增第二套）
    op.add_column("ai_run_events", sa.Column("builder_run_id", sa.Uuid(), nullable=True))
    op.alter_column("ai_run_events", "run_id", nullable=True)
    op.create_foreign_key(
        "fk_ai_run_events_builder_run",
        "ai_run_events",
        "ai_builder_runs",
        ["builder_run_id"],
        ["id"],
        ondelete="CASCADE",
    )
    op.create_index("ix_ai_run_events_builder", "ai_run_events", ["builder_run_id", "seq"])
    op.create_check_constraint(
        "ck_ai_run_events_owner",
        "ai_run_events",
        "(run_id IS NOT NULL) <> (builder_run_id IS NOT NULL)",
    )

    for table, prefix in BUSINESS_ENTITIES:
        sequence = f"{table}_business_number_seq"
        op.execute(f"CREATE SEQUENCE public.{sequence} AS bigint NO CYCLE")
        op.execute(f"ALTER SEQUENCE public.{sequence} OWNED BY public.{table}.business_number")
        op.execute(
            f"""
            CREATE TRIGGER verix_business_number
            BEFORE INSERT OR UPDATE OF business_number ON public.{table}
            FOR EACH ROW EXECUTE FUNCTION public.verix_assign_business_number(
                '{prefix}', 'public.{sequence}'
            )
            """
        )

    permissions = sa.table("identity_permissions", sa.column("code", sa.String(64)))
    grants = sa.table(
        "identity_role_permissions",
        sa.column("role_id", sa.Uuid()),
        sa.column("permission_code", sa.String(64)),
    )
    op.bulk_insert(permissions, [{"code": PERMISSION}])
    op.execute(
        grants.insert().values(
            role_id=sa.text("'00000000-0000-0000-0000-000000000001'::uuid"),
            permission_code=PERMISSION,
        )
    )


def downgrade() -> None:
    op.execute(
        sa.text("DELETE FROM identity_role_permissions WHERE permission_code = :c").bindparams(
            c=PERMISSION
        )
    )
    op.execute(sa.text("DELETE FROM identity_permissions WHERE code = :c").bindparams(c=PERMISSION))
    op.drop_constraint("ck_ai_run_events_owner", "ai_run_events", type_="check")
    op.drop_index("ix_ai_run_events_builder", table_name="ai_run_events")
    op.drop_constraint("fk_ai_run_events_builder_run", "ai_run_events", type_="foreignkey")
    op.alter_column("ai_run_events", "run_id", nullable=False)
    op.drop_column("ai_run_events", "builder_run_id")
    for table in (
        "ai_builder_plans",
        "ai_builder_runs",
        "ai_builder_messages",
        "ai_builder_workspace_assets",
        "ai_builder_workspaces",
    ):
        op.drop_table(table)
        op.execute(f"DROP SEQUENCE IF EXISTS public.{table}_business_number_seq")
