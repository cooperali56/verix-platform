from .contracts import Category, EventType

EVENTS: dict[str, EventType] = {}
ROUTES: dict[tuple[str, str], EventType] = {}


def register(
    code: str,
    module: str,
    category: Category,
    resource: str,
    *,
    route: tuple[str, str] | None = None,
    fields: tuple[str, ...] = (),
) -> EventType:
    if code in EVENTS or (route is not None and route in ROUTES):
        raise ValueError("Duplicate audit event registration")
    event = EventType(code, module, category, resource, frozenset(fields))
    EVENTS[code] = event
    if route:
        ROUTES[route] = event
    return event


LOGIN = register("auth.login", "auth", Category.LOGIN, "user", route=("POST", "/identity/login"))
LOGOUT = register(
    "auth.logout", "auth", Category.LOGIN, "session", route=("POST", "/identity/logout")
)
REFRESH_REPLAY = register("auth.refresh_replay", "auth", Category.SECURITY, "session")
REFRESH = register(
    "auth.refresh", "auth", Category.LOGIN, "session", route=("POST", "/identity/refresh")
)
ROLE_CREATE = register(
    "role.create",
    "rbac",
    Category.OPERATION,
    "role",
    route=("POST", "/identity/roles"),
    fields=("name", "permissions"),
)
ROLE_UPDATE = register(
    "role.update",
    "rbac",
    Category.OPERATION,
    "role",
    route=("PUT", "/identity/roles/{role_id}"),
    fields=("name", "permissions"),
)
ROLE_DELETE = register(
    "role.delete",
    "rbac",
    Category.OPERATION,
    "role",
    route=("DELETE", "/identity/roles/{role_id}"),
    fields=("name", "permissions"),
)
ASSIGN = register(
    "user.roles",
    "rbac",
    Category.SECURITY,
    "user",
    route=("PUT", "/identity/members/{user_id}/roles"),
    fields=("roles",),
)
USER_STATUS = register(
    "user.status",
    "rbac",
    Category.SECURITY,
    "user",
    route=("PUT", "/identity/members/{user_id}/status"),
    fields=("enabled",),
)
USER_DELETE = register(
    "user.delete",
    "rbac",
    Category.SECURITY,
    "user",
    route=("DELETE", "/identity/members/{user_id}"),
    fields=("enabled", "roles"),
)
USER_CREATE = register(
    "user.create",
    "accounts",
    Category.OPERATION,
    "user",
    route=("POST", "/identity/users"),
    fields=("username", "display_name", "enabled"),
)
USER_UPDATE = register(
    "user.update",
    "accounts",
    Category.OPERATION,
    "user",
    route=("PUT", "/identity/users/{user_id}"),
    fields=("username", "display_name"),
)
RESET = register(
    "user.reset",
    "accounts",
    Category.SECURITY,
    "user",
    route=("PUT", "/identity/users/{user_id}/password-reset"),
)
RECOVER = register(
    "user.recover", "accounts", Category.SECURITY, "user", route=("POST", "/identity/recover")
)
PROFILE = register(
    "profile.update",
    "accounts",
    Category.OPERATION,
    "user",
    route=("PUT", "/identity/profile"),
    fields=("display_name",),
)
PASSWORD = register(
    "profile.password",
    "accounts",
    Category.SECURITY,
    "user",
    route=("PUT", "/identity/profile/password"),
)
SESSIONS = register(
    "session.revoke_others",
    "accounts",
    Category.SECURITY,
    "user",
    route=("DELETE", "/identity/profile/sessions"),
    fields=("count",),
)
SESSION = register(
    "session.revoke",
    "accounts",
    Category.SECURITY,
    "session",
    route=("DELETE", "/identity/profile/sessions/{session_id}"),
    fields=("count",),
)
CONFIG = register(
    "config.update",
    "system",
    Category.OPERATION,
    "configuration",
    route=("PUT", "/system/configuration"),
    fields=(
        "platform_name",
        "login_attempts",
        "default_locale",
        "default_theme",
        "default_density",
    ),
)
BOOTSTRAP = register("user.bootstrap", "accounts", Category.SECURITY, "user")
EXPORT = register(
    "audit.export",
    "audit",
    Category.SECURITY,
    "audit",
    route=("GET", "/audit/export"),
    fields=("count",),
)
ACCESS = register("access.denied", "security", Category.SECURITY, "endpoint")
TASK_SUBMIT = register(
    "task.submit",
    "tasks",
    Category.OPERATION,
    "task",
    route=("POST", "/tasks"),
    fields=("kind", "status"),
)
TASK_CANCEL = register(
    "task.cancel",
    "tasks",
    Category.OPERATION,
    "task",
    route=("POST", "/tasks/{task_id}/cancel"),
    fields=("status",),
)
TASK_RETRY = register(
    "task.retry",
    "tasks",
    Category.OPERATION,
    "task",
    route=("POST", "/tasks/{task_id}/retry"),
    fields=("status",),
)
TASK_SCHEDULE = register(
    "task.schedule",
    "tasks",
    Category.OPERATION,
    "schedule",
    route=("PUT", "/tasks/schedules/{kind}"),
    fields=("kind", "enabled", "interval_seconds"),
)
TASK_FINISH = register(
    "task.finish",
    "tasks",
    Category.OPERATION,
    "task",
    fields=("kind", "status", "count"),
)
AUDIT_PURGE = register(
    "task.audit_purge",
    "tasks",
    Category.SECURITY,
    "audit",
    fields=("count",),
)

PROJECT_CREATE = register(
    "project.create",
    "projects",
    Category.OPERATION,
    "project",
    route=("POST", "/projects"),
    fields=("business_number",),
)
PROJECT_ACCESS = register(
    "project.access",
    "projects",
    Category.SECURITY,
    "project",
    route=("GET", "/projects/{project_id}"),
)
