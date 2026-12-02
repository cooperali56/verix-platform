"""Persist dynamic platform settings and their change history."""

from uuid import UUID

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects.postgresql import JSONB

revision = "0005_system_configuration"
down_revision = "0004_accounts"
branch_labels = None
depends_on = None

CODES = ("config:read", "config:update")


def upgrade() -> None:
    state = op.create_table(
        "system_configuration",
        sa.Column("id", sa.Integer(), primary_key=True, autoincrement=False),
        sa.Column("version", sa.Integer(), nullable=False),
        sa.Column("overrides", JSONB(), nullable=False),
        sa.CheckConstraint("id = 1 AND version >= 1", name="singleton_version"),
    )
    op.create_table(
        "system_configuration_changes",
        sa.Column("version", sa.Integer(), primary_key=True, autoincrement=False),
        sa.Column("actor_id", sa.Uuid(), nullable=False),
        sa.Column("request_id", sa.String(36), nullable=False),
        sa.Column("changed_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("before", JSONB(), nullable=False),
        sa.Column("after", JSONB(), nullable=False),
    )
    op.execute(state.insert().values(id=1, version=1, overrides=sa.literal({}, JSONB())))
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
    op.drop_table("system_configuration_changes")
    op.drop_table("system_configuration")
