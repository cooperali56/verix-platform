"""Register the initial RBAC catalog and migrate existing identity accounts."""

from uuid import UUID

import sqlalchemy as sa
from alembic import op

revision = "0003_rbac"
down_revision = "0002_identity"
branch_labels = None
depends_on = None

# Migration snapshots stay independent of the runtime catalog.
SUPER = UUID(int=1)
MANAGER = UUID(int=2)
VIEWER = UUID(int=3)
ROLE_CODES = ("role:read", "role:create", "role:update", "role:delete")
SYSTEM = "system:read"
CODES = (SYSTEM, *ROLE_CODES, "user:assign", "user:status")


def upgrade() -> None:
    op.add_column("identity_users", sa.Column("sessions_valid_after", sa.DateTime(timezone=True)))
    roles = op.create_table(
        "identity_roles",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column("name", sa.String(80), unique=True, nullable=False),
        sa.Column("builtin", sa.Boolean(), nullable=False),
    )
    permissions = op.create_table(
        "identity_permissions", sa.Column("code", sa.String(64), primary_key=True)
    )
    role_permissions = op.create_table(
        "identity_role_permissions",
        sa.Column(
            "role_id",
            sa.Uuid(),
            sa.ForeignKey("identity_roles.id", ondelete="CASCADE"),
            primary_key=True,
        ),
        sa.Column(
            "permission_code",
            sa.String(64),
            sa.ForeignKey("identity_permissions.code"),
            primary_key=True,
            index=True,
        ),
    )
    user_roles = op.create_table(
        "identity_user_roles",
        sa.Column(
            "user_id",
            sa.Uuid(),
            sa.ForeignKey("identity_users.id", ondelete="CASCADE"),
            primary_key=True,
        ),
        sa.Column(
            "role_id", sa.Uuid(), sa.ForeignKey("identity_roles.id"), primary_key=True, index=True
        ),
    )
    op.bulk_insert(
        roles,
        [
            {"id": SUPER, "name": "super-admin", "builtin": True},
            {"id": MANAGER, "name": "role-admin", "builtin": True},
            {"id": VIEWER, "name": "system-viewer", "builtin": True},
        ],
    )
    op.bulk_insert(permissions, [{"code": code} for code in CODES])
    for role, codes in ((SUPER, CODES), (MANAGER, (SYSTEM, *ROLE_CODES)), (VIEWER, (SYSTEM,))):
        op.bulk_insert(
            role_permissions, [{"role_id": role, "permission_code": code} for code in codes]
        )
    users = sa.table(
        "identity_users", sa.column("id", sa.Uuid()), sa.column("is_admin", sa.Boolean())
    )
    op.execute(
        user_roles.insert().from_select(
            ["user_id", "role_id"], sa.select(users.c.id, sa.literal(VIEWER, sa.Uuid()))
        )
    )
    op.execute(
        user_roles.insert().from_select(
            ["user_id", "role_id"],
            sa.select(users.c.id, sa.literal(SUPER, sa.Uuid())).where(users.c.is_admin.is_(True)),
        )
    )


def downgrade() -> None:
    op.drop_table("identity_user_roles")
    op.drop_table("identity_role_permissions")
    op.drop_table("identity_permissions")
    op.drop_table("identity_roles")
    op.drop_column("identity_users", "sessions_valid_after")
