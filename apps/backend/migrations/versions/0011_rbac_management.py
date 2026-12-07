"""Add role metadata/status and the permission management read permission."""

from uuid import UUID

import sqlalchemy as sa
from alembic import op

revision = "0011_rbac_management"
down_revision = "0010_frontend_asset_permission"
branch_labels = None
depends_on = None

PERMISSION_READ = "permission:read"
SUPER = UUID(int=1)
MANAGER = UUID(int=2)
DISPLAY_NAMES = {
    "super-admin": "超级管理员",
    "role-admin": "角色管理员",
    "system-viewer": "系统查看员",
}


def upgrade() -> None:
    op.add_column("identity_roles", sa.Column("display_name", sa.String(80), nullable=True))
    op.add_column("identity_roles", sa.Column("description", sa.String(255), nullable=True))
    op.add_column(
        "identity_roles",
        sa.Column("enabled", sa.Boolean(), nullable=False, server_default=sa.true()),
    )
    op.add_column(
        "identity_roles",
        sa.Column(
            "created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()
        ),
    )
    op.create_index("ix_identity_roles_enabled", "identity_roles", ["enabled"])
    roles = sa.table(
        "identity_roles",
        sa.column("name", sa.String(80)),
        sa.column("display_name", sa.String(80)),
    )
    for name, display_name in DISPLAY_NAMES.items():
        op.execute(roles.update().where(roles.c.name == name).values(display_name=display_name))

    permissions = sa.table("identity_permissions", sa.column("code", sa.String(64)))
    grants = sa.table(
        "identity_role_permissions",
        sa.column("role_id", sa.Uuid()),
        sa.column("permission_code", sa.String(64)),
    )
    op.bulk_insert(permissions, [{"code": PERMISSION_READ}])
    op.bulk_insert(
        grants,
        [
            {"role_id": SUPER, "permission_code": PERMISSION_READ},
            {"role_id": MANAGER, "permission_code": PERMISSION_READ},
        ],
    )


def downgrade() -> None:
    grants = sa.table("identity_role_permissions", sa.column("permission_code", sa.String(64)))
    permissions = sa.table("identity_permissions", sa.column("code", sa.String(64)))
    op.execute(grants.delete().where(grants.c.permission_code == PERMISSION_READ))
    op.execute(permissions.delete().where(permissions.c.code == PERMISSION_READ))
    op.drop_index("ix_identity_roles_enabled", table_name="identity_roles")
    op.drop_column("identity_roles", "created_at")
    op.drop_column("identity_roles", "enabled")
    op.drop_column("identity_roles", "description")
    op.drop_column("identity_roles", "display_name")
