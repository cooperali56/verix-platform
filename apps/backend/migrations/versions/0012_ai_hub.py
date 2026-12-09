"""Introduce the AI Hub asset, capability, resource and run model with business numbers."""

from typing import Any
from uuid import UUID

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects.postgresql import JSONB

revision = "0012_ai_hub"
down_revision = "0011_rbac_management"
branch_labels = None
depends_on = None

# (table, prefix)
BUSINESS_ENTITIES = (
    ("ai_assets", "AST"),
    ("ai_capabilities", "CAP"),
    ("ai_resources", "RES"),
    ("ai_runs", "AIR"),
)

PERMISSIONS = (
    "ai:asset:read",
    "ai:asset:write",
    "ai:capability:read",
    "ai:capability:publish",
    "ai:resource:read",
    "ai:resource:write",
    "ai:run:read",
    "ai:run:submit",
    "ai:run:cancel",
)

SUPER_ADMIN = UUID(int=1)


def _uuid_pk() -> sa.Column[Any]:
    return sa.Column("id", sa.Uuid(), server_default=sa.text("pg_catalog.uuidv7()"), nullable=False)


def upgrade() -> None:
    op.create_table(
        "ai_assets",
        _uuid_pk(),
        sa.Column("business_number", sa.String(23), nullable=False),
        sa.Column("project_id", sa.Uuid(), nullable=False),
        sa.Column("owner_id", sa.Uuid(), nullable=False),
        sa.Column("type", sa.String(32), nullable=False),
        sa.Column("name", sa.String(120), nullable=False),
        sa.Column("description", sa.String(1000), nullable=True),
        sa.Column("tags", JSONB(), nullable=False, server_default=sa.text("'{}'")),
        sa.Column("status", sa.String(20), nullable=False, server_default="draft"),
        sa.Column("enabled", sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.Column("config", JSONB(), nullable=False, server_default=sa.text("'{}'")),
        sa.Column(
            "created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False
        ),
        sa.Column(
            "updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False
        ),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("business_number"),
        sa.UniqueConstraint("project_id", "type", "name", name="uq_ai_assets_project_type_name"),
    )
    op.create_index(
        "ix_ai_assets_project_type", "ai_assets", ["project_id", "type", "updated_at", "id"]
    )
    op.create_index("ix_ai_assets_updated", "ai_assets", ["updated_at", "id"])

    op.create_table(
        "ai_asset_versions",
        _uuid_pk(),
        sa.Column("asset_id", sa.Uuid(), nullable=False),
        sa.Column("version", sa.Integer(), nullable=False),
        sa.Column("stage", sa.String(20), nullable=False, server_default="draft"),
        sa.Column("config_snapshot", JSONB(), nullable=False, server_default=sa.text("'{}'")),
        sa.Column("notes", sa.String(1000), nullable=True),
        sa.Column(
            "created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False
        ),
        sa.PrimaryKeyConstraint("id"),
        sa.ForeignKeyConstraint(["asset_id"], ["ai_assets.id"], ondelete="CASCADE"),
        sa.UniqueConstraint("asset_id", "version", name="uq_ai_asset_versions_asset_version"),
    )
    op.create_index(
        "ix_ai_asset_versions_asset_stage", "ai_asset_versions", ["asset_id", "stage", "version"]
    )

    op.create_table(
        "ai_capabilities",
        _uuid_pk(),
        sa.Column("business_number", sa.String(23), nullable=False),
        sa.Column("project_id", sa.Uuid(), nullable=False),
        sa.Column("owner_id", sa.Uuid(), nullable=False),
        sa.Column("name", sa.String(120), nullable=False),
        sa.Column("description", sa.String(1000), nullable=True),
        sa.Column("execution_type", sa.String(32), nullable=False),
        sa.Column("input_schema", JSONB(), nullable=False, server_default=sa.text("'{}'")),
        sa.Column("output_schema", JSONB(), nullable=False, server_default=sa.text("'{}'")),
        sa.Column("asset_id", sa.Uuid(), nullable=True),
        sa.Column("status", sa.String(20), nullable=False, server_default="draft"),
        sa.Column("enabled", sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.Column(
            "created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False
        ),
        sa.Column(
            "updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False
        ),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("business_number"),
        sa.UniqueConstraint("project_id", "name", name="uq_ai_capabilities_project_name"),
        sa.ForeignKeyConstraint(["asset_id"], ["ai_assets.id"], ondelete="SET NULL"),
    )
    op.create_index(
        "ix_ai_capabilities_project", "ai_capabilities", ["project_id", "updated_at", "id"]
    )

    op.create_table(
        "ai_capability_versions",
        _uuid_pk(),
        sa.Column("capability_id", sa.Uuid(), nullable=False),
        sa.Column("version", sa.Integer(), nullable=False),
        sa.Column("stage", sa.String(20), nullable=False, server_default="draft"),
        sa.Column("execution_type", sa.String(32), nullable=False),
        sa.Column("asset_id", sa.Uuid(), nullable=True),
        sa.Column("asset_version", sa.Integer(), nullable=True),
        sa.Column("model_resource_id", sa.Uuid(), nullable=True),
        sa.Column("dependencies", JSONB(), nullable=False, server_default=sa.text("'{}'")),
        sa.Column("input_schema", JSONB(), nullable=False, server_default=sa.text("'{}'")),
        sa.Column("output_schema", JSONB(), nullable=False, server_default=sa.text("'{}'")),
        sa.Column(
            "created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False
        ),
        sa.PrimaryKeyConstraint("id"),
        sa.ForeignKeyConstraint(["capability_id"], ["ai_capabilities.id"], ondelete="CASCADE"),
        sa.UniqueConstraint(
            "capability_id", "version", name="uq_ai_capability_versions_cap_version"
        ),
    )
    op.create_index(
        "ix_ai_capability_versions_cap_stage",
        "ai_capability_versions",
        ["capability_id", "stage", "version"],
    )

    op.create_table(
        "ai_resources",
        _uuid_pk(),
        sa.Column("business_number", sa.String(23), nullable=False),
        sa.Column("project_id", sa.Uuid(), nullable=False),
        sa.Column("owner_id", sa.Uuid(), nullable=False),
        sa.Column("type", sa.String(32), nullable=False),
        sa.Column("name", sa.String(120), nullable=False),
        sa.Column("description", sa.String(1000), nullable=True),
        sa.Column("config", JSONB(), nullable=False, server_default=sa.text("'{}'")),
        sa.Column("enabled", sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.Column(
            "created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False
        ),
        sa.Column(
            "updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False
        ),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("business_number"),
        sa.UniqueConstraint("project_id", "type", "name", name="uq_ai_resources_project_type_name"),
    )
    op.create_index("ix_ai_resources_project_type", "ai_resources", ["project_id", "type", "id"])

    op.create_table(
        "ai_runs",
        _uuid_pk(),
        sa.Column("business_number", sa.String(23), nullable=False),
        sa.Column("project_id", sa.Uuid(), nullable=False),
        sa.Column("actor_id", sa.Uuid(), nullable=True),
        sa.Column("capability_id", sa.Uuid(), nullable=False),
        sa.Column("capability_version", sa.Integer(), nullable=False),
        sa.Column("provider", sa.String(32), nullable=False),
        sa.Column("status", sa.String(20), nullable=False, server_default="queued"),
        sa.Column("input", JSONB(), nullable=False, server_default=sa.text("'{}'")),
        sa.Column("output", JSONB(), nullable=True),
        sa.Column("error_code", sa.String(40), nullable=True),
        sa.Column("error_message", sa.String(2000), nullable=True),
        sa.Column("usage", JSONB(), nullable=True),
        sa.Column("trace_id", sa.String(64), nullable=True),
        sa.Column("task_run_id", sa.Uuid(), nullable=True),
        sa.Column("idempotency_key", sa.Uuid(), nullable=True),
        sa.Column(
            "created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False
        ),
        sa.Column(
            "updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False
        ),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("business_number"),
        sa.UniqueConstraint("actor_id", "idempotency_key", name="uq_ai_runs_actor_idempotency"),
        sa.ForeignKeyConstraint(["task_run_id"], ["task_runs.id"], ondelete="SET NULL"),
    )
    op.create_index(
        "ix_ai_runs_project_status", "ai_runs", ["project_id", "status", "created_at", "id"]
    )
    op.create_index("ix_ai_runs_capability", "ai_runs", ["capability_id", "created_at", "id"])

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
    op.bulk_insert(permissions, [{"code": code} for code in PERMISSIONS])
    op.bulk_insert(
        grants, [{"role_id": SUPER_ADMIN, "permission_code": code} for code in PERMISSIONS]
    )


def downgrade() -> None:
    for code in PERMISSIONS:
        op.execute(
            sa.text("DELETE FROM identity_role_permissions WHERE permission_code = :c").bindparams(
                c=code
            )
        )
        op.execute(sa.text("DELETE FROM identity_permissions WHERE code = :c").bindparams(c=code))
    for table in (
        "ai_runs",
        "ai_resources",
        "ai_capability_versions",
        "ai_capabilities",
        "ai_asset_versions",
        "ai_assets",
    ):
        op.drop_table(table)
        op.execute(f"DROP SEQUENCE IF EXISTS public.{table}_business_number_seq")
