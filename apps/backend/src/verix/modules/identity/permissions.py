from enum import StrEnum


class Permission(StrEnum):
    SYSTEM_READ = "system:read"
    FRONTEND_ASSET_READ = "frontend_asset:read"
    ROLE_READ = "role:read"
    ROLE_CREATE = "role:create"
    ROLE_UPDATE = "role:update"
    ROLE_DELETE = "role:delete"
    USER_ASSIGN = "user:assign"
    USER_STATUS = "user:status"
    USER_READ = "user:read"
    USER_CREATE = "user:create"
    USER_UPDATE = "user:update"
    AUDIT_READ = "audit:read"
    AUDIT_EXPORT = "audit:export"
    CONFIG_READ = "config:read"
    CONFIG_UPDATE = "config:update"
    TASK_READ = "task:read"
    TASK_SUBMIT = "task:submit"
    TASK_CANCEL = "task:cancel"
    TASK_RETRY = "task:retry"
    TASK_SCHEDULE = "task:schedule"
    PROJECT_READ = "project:read"
    PROJECT_CREATE = "project:create"
    USER_RESET = "user:reset-password"


SUPER_ADMIN = "super-admin"
ROLE_ADMIN = "role-admin"
SYSTEM_VIEWER = "system-viewer"
PROTECTED_PERMISSIONS = frozenset(
    {
        Permission.TASK_READ,
        Permission.TASK_SUBMIT,
        Permission.TASK_CANCEL,
        Permission.TASK_RETRY,
        Permission.TASK_SCHEDULE,
        Permission.AUDIT_READ,
        Permission.AUDIT_EXPORT,
        Permission.CONFIG_READ,
        Permission.CONFIG_UPDATE,
        Permission.USER_ASSIGN,
        Permission.USER_STATUS,
        Permission.USER_READ,
        Permission.USER_CREATE,
        Permission.USER_UPDATE,
        Permission.USER_RESET,
    }
)
