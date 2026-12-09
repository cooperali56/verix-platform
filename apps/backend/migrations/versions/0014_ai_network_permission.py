"""Register the AI Hub private-network (SSRF allowlist) permission.

仅超级管理员默认持有；该权限允许 AI 资源访问内网/回环地址。
"""

from uuid import UUID

import sqlalchemy as sa
from alembic import op

revision = "0014_ai_network_permission"
down_revision = "0013_ai_run_events"
branch_labels = None
depends_on = None

CODE = "ai:network:private"
SUPER_ADMIN = UUID(int=1)


def upgrade() -> None:
    permissions = sa.table("identity_permissions", sa.column("code", sa.String(64)))
    grants = sa.table(
        "identity_role_permissions",
        sa.column("role_id", sa.Uuid()),
        sa.column("permission_code", sa.String(64)),
    )
    op.bulk_insert(permissions, [{"code": CODE}])
    op.bulk_insert(grants, [{"role_id": SUPER_ADMIN, "permission_code": CODE}])


def downgrade() -> None:
    grants = sa.table("identity_role_permissions", sa.column("permission_code", sa.String(64)))
    permissions = sa.table("identity_permissions", sa.column("code", sa.String(64)))
    op.execute(grants.delete().where(grants.c.permission_code == CODE))
    op.execute(permissions.delete().where(permissions.c.code == CODE))
