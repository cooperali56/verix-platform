"""Add account profiles, recovery metadata and login records."""

from uuid import UUID

import sqlalchemy as sa
from alembic import op

revision = "0004_accounts"
down_revision = "0003_rbac"
branch_labels = None
depends_on = None

CODES = ("user:read", "user:create", "user:update", "user:reset-password")


def upgrade() -> None:
    op.add_column("identity_users", sa.Column("display_name", sa.String(100)))
    op.add_column("identity_users", sa.Column("reset_digest", sa.String(64)))
    op.add_column("identity_users", sa.Column("reset_expires_at", sa.DateTime(timezone=True)))
    op.create_table(
        "identity_login_records",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column(
            "user_id",
            sa.Uuid(),
            sa.ForeignKey("identity_users.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("occurred_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("success", sa.Boolean(), nullable=False),
    )
    op.create_index(
        "ix_identity_login_records_user_time", "identity_login_records", ["user_id", "occurred_at"]
    )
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
    op.drop_table("identity_login_records")
    op.drop_column("identity_users", "reset_expires_at")
    op.drop_column("identity_users", "reset_digest")
    op.drop_column("identity_users", "display_name")
