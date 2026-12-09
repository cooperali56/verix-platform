"""Introduce business integration tables: scene bindings, candidates, links, feedback.

Scene 定义由代码受控注册（不是 AI 资产），本迁移只增加绑定关系、
业务候选结果、采用后业务对象引用与业务反馈。
"""

from typing import Any

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects.postgresql import JSONB

revision = "0016_ai_business_integration"
down_revision = "0015_ai_builder"
branch_labels = None
depends_on = None

BUSINESS_ENTITIES = (
    ("ai_business_candidates", "BCN"),
    ("ai_business_feedback", "BFB"),
)

PERMISSIONS = (
    "ai:scene:read",
    "ai:scene:bind",
    "ai:scene:execute",
    "ai:candidate:read",
    "ai:candidate:adopt",
    "ai:feedback:write",
)


def _pk() -> sa.Column[Any]:
    return sa.Column("id", sa.Uuid(), server_default=sa.text("pg_catalog.uuidv7()"), nullable=False)


def upgrade() -> None:
    op.create_table(
        "ai_scene_bindings",
        _pk(),
        sa.Column("project_id", sa.Uuid(), nullable=False),
        sa.Column("scene_key", sa.String(80), nullable=False),
        sa.Column("scene_version", sa.String(20), nullable=False),
        sa.Column("capability_id", sa.Uuid(), nullable=False),
        sa.Column("capability_version", sa.Integer(), nullable=False),
        sa.Column("status", sa.String(20), nullable=False, server_default="active"),
        sa.Column("binding_revision", sa.Integer(), nullable=False, server_default="1"),
        sa.Column("created_by", sa.Uuid(), nullable=False),
        sa.Column(
            "created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False
        ),
        sa.Column(
            "updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False
        ),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("project_id", "scene_key", name="uq_ai_scene_bindings_project_scene"),
    )
    op.create_index("ix_ai_scene_bindings_scene", "ai_scene_bindings", ["scene_key", "project_id"])

    op.create_table(
        "ai_business_candidates",
        _pk(),
        sa.Column("business_number", sa.String(23), nullable=False),
        sa.Column("project_id", sa.Uuid(), nullable=False),
        sa.Column("actor_id", sa.Uuid(), nullable=False),
        sa.Column("scene_key", sa.String(80), nullable=False),
        sa.Column("scene_version", sa.String(20), nullable=False),
        sa.Column("binding_revision", sa.Integer(), nullable=True),
        sa.Column("run_id", sa.Uuid(), nullable=False),
        sa.Column("capability_id", sa.Uuid(), nullable=False),
        sa.Column("capability_version", sa.Integer(), nullable=False),
        sa.Column("business_ref", JSONB(), nullable=False, server_default=sa.text("'{}'")),
        sa.Column("payload", JSONB(), nullable=False, server_default=sa.text("'{}'")),
        sa.Column("items", JSONB(), nullable=False, server_default=sa.text("'[]'")),
        sa.Column("status", sa.String(20), nullable=False, server_default="pending"),
        sa.Column("adopted_refs", JSONB(), nullable=False, server_default=sa.text("'[]'")),
        sa.Column("idempotency_key", sa.Uuid(), nullable=True),
        sa.Column(
            "created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False
        ),
        sa.Column("decided_at", sa.DateTime(timezone=True), nullable=True),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("business_number"),
        sa.UniqueConstraint("actor_id", "idempotency_key", name="uq_ai_business_candidates_idem"),
    )
    op.create_index(
        "ix_ai_business_candidates_project",
        "ai_business_candidates",
        ["project_id", "status", "created_at", "id"],
    )
    op.create_index("ix_ai_business_candidates_run", "ai_business_candidates", ["run_id"])

    op.create_table(
        "ai_business_links",
        _pk(),
        sa.Column("candidate_id", sa.Uuid(), nullable=False),
        sa.Column("project_id", sa.Uuid(), nullable=False),
        sa.Column("object_type", sa.String(64), nullable=False),
        sa.Column("object_id", sa.String(64), nullable=False),
        sa.Column(
            "created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False
        ),
        sa.PrimaryKeyConstraint("id"),
        sa.ForeignKeyConstraint(
            ["candidate_id"], ["ai_business_candidates.id"], ondelete="CASCADE"
        ),
        sa.UniqueConstraint(
            "candidate_id", "object_type", "object_id", name="uq_ai_business_links_target"
        ),
    )
    op.create_index(
        "ix_ai_business_links_object", "ai_business_links", ["object_type", "object_id"]
    )

    op.create_table(
        "ai_business_feedback",
        _pk(),
        sa.Column("business_number", sa.String(23), nullable=False),
        sa.Column("project_id", sa.Uuid(), nullable=False),
        sa.Column("actor_id", sa.Uuid(), nullable=False),
        sa.Column("scene_key", sa.String(80), nullable=False),
        sa.Column("run_id", sa.Uuid(), nullable=False),
        sa.Column("candidate_id", sa.Uuid(), nullable=True),
        sa.Column("capability_id", sa.Uuid(), nullable=False),
        sa.Column("capability_version", sa.Integer(), nullable=False),
        sa.Column("verdict", sa.String(20), nullable=False),
        sa.Column("adoption", sa.String(20), nullable=False),
        sa.Column("reason", sa.String(1000), nullable=True),
        sa.Column("edited_summary", sa.String(2000), nullable=True),
        sa.Column(
            "created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False
        ),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("business_number"),
    )
    op.create_index("ix_ai_business_feedback_run", "ai_business_feedback", ["run_id"])
    op.create_index(
        "ix_ai_business_feedback_scene", "ai_business_feedback", ["scene_key", "created_at"]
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
    op.bulk_insert(permissions, [{"code": code} for code in PERMISSIONS])
    for code in PERMISSIONS:
        op.execute(
            grants.insert().values(
                role_id=sa.text("'00000000-0000-0000-0000-000000000001'::uuid"),
                permission_code=code,
            )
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
        "ai_business_feedback",
        "ai_business_links",
        "ai_business_candidates",
        "ai_scene_bindings",
    ):
        op.drop_table(table)
    for table, _ in BUSINESS_ENTITIES:
        op.execute(f"DROP SEQUENCE IF EXISTS public.{table}_business_number_seq")
