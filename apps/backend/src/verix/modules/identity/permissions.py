from dataclasses import dataclass
from enum import StrEnum


class Permission(StrEnum):
    SYSTEM_READ = "system:read"
    FRONTEND_ASSET_READ = "frontend_asset:read"
    ROLE_READ = "role:read"
    PERMISSION_READ = "permission:read"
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
    AI_ASSET_READ = "ai:asset:read"
    AI_ASSET_WRITE = "ai:asset:write"
    AI_CAPABILITY_READ = "ai:capability:read"
    AI_CAPABILITY_PUBLISH = "ai:capability:publish"
    AI_RESOURCE_READ = "ai:resource:read"
    AI_RESOURCE_WRITE = "ai:resource:write"
    AI_RUN_READ = "ai:run:read"
    AI_RUN_SUBMIT = "ai:run:submit"
    AI_RUN_CANCEL = "ai:run:cancel"
    AI_NETWORK_PRIVATE = "ai:network:private"
    AI_BUILDER_USE = "ai:builder:use"
    AI_SCENE_READ = "ai:scene:read"
    AI_SCENE_BIND = "ai:scene:bind"
    AI_SCENE_EXECUTE = "ai:scene:execute"
    AI_CANDIDATE_READ = "ai:candidate:read"
    AI_CANDIDATE_ADOPT = "ai:candidate:adopt"
    AI_FEEDBACK_WRITE = "ai:feedback:write"
    AI_EVAL_READ = "ai:eval:read"
    AI_EVAL_WRITE = "ai:eval:write"
    AI_EVAL_RUN = "ai:eval:run"
    AI_EVAL_REVIEW = "ai:eval:review"
    AI_QUALITY_READ = "ai:quality:read"
    AI_QUALITY_MANAGE = "ai:quality:manage"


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


@dataclass(frozen=True, slots=True)
class PermissionDefinition:
    code: Permission
    name: str
    module: str
    description: str
    protected: bool


# Application-registered metadata for the real authorization catalog. Permissions
# remain code-first and are persisted in identity_permissions for foreign keys.
PERMISSION_DEFINITIONS: tuple[PermissionDefinition, ...] = (
    PermissionDefinition(
        Permission.USER_READ, "查看用户", "用户与权限", "读取账号列表、详情与登录记录", True
    ),
    PermissionDefinition(
        Permission.USER_CREATE, "新建用户", "用户与权限", "创建用户账号并签发设置凭据", True
    ),
    PermissionDefinition(Permission.USER_UPDATE, "编辑用户", "用户与权限", "修改账号资料", True),
    PermissionDefinition(
        Permission.USER_ASSIGN, "分配角色", "用户与权限", "调整用户的角色绑定", True
    ),
    PermissionDefinition(
        Permission.USER_STATUS, "启停用户", "用户与权限", "启用或停用用户账号", True
    ),
    PermissionDefinition(
        Permission.USER_RESET, "重置用户密码", "用户与权限", "签发一次性密码设置凭据", True
    ),
    PermissionDefinition(
        Permission.ROLE_READ, "查看角色", "用户与权限", "读取角色、授权与关联用户", False
    ),
    PermissionDefinition(Permission.ROLE_CREATE, "新建角色", "用户与权限", "创建自定义角色", False),
    PermissionDefinition(
        Permission.ROLE_UPDATE, "编辑角色", "用户与权限", "修改角色资料、状态与权限授权", False
    ),
    PermissionDefinition(
        Permission.ROLE_DELETE, "删除角色", "用户与权限", "删除无用户绑定的自定义角色", False
    ),
    PermissionDefinition(
        Permission.PERMISSION_READ,
        "查看权限目录",
        "用户与权限",
        "读取系统注册的权限点与授权关系",
        False,
    ),
    PermissionDefinition(
        Permission.SYSTEM_READ, "查看系统状态", "系统设置", "读取健康检查与系统运行状态", False
    ),
    PermissionDefinition(
        Permission.FRONTEND_ASSET_READ, "查看前端资产", "系统设置", "读取平台前端资产预览", False
    ),
    PermissionDefinition(Permission.CONFIG_READ, "查看配置", "系统设置", "读取平台配置", True),
    PermissionDefinition(Permission.CONFIG_UPDATE, "修改配置", "系统设置", "修改平台配置", True),
    PermissionDefinition(Permission.AUDIT_READ, "查看审计", "审计", "读取安全与操作审计事件", True),
    PermissionDefinition(Permission.AUDIT_EXPORT, "导出审计", "审计", "导出审计事件", True),
    PermissionDefinition(Permission.TASK_READ, "查看任务", "任务", "读取任务与调度状态", True),
    PermissionDefinition(Permission.TASK_SUBMIT, "提交任务", "任务", "提交后台任务", True),
    PermissionDefinition(Permission.TASK_CANCEL, "取消任务", "任务", "取消后台任务", True),
    PermissionDefinition(Permission.TASK_RETRY, "重试任务", "任务", "重试失败任务", True),
    PermissionDefinition(Permission.TASK_SCHEDULE, "管理调度", "任务", "启用或停用任务调度", True),
    PermissionDefinition(Permission.PROJECT_READ, "查看项目", "项目", "读取项目列表与详情", False),
    PermissionDefinition(Permission.PROJECT_CREATE, "新建项目", "项目", "创建项目", False),
    PermissionDefinition(
        Permission.AI_ASSET_READ, "查看 AI 资产", "AI Hub", "读取 AI 资产与版本", False
    ),
    PermissionDefinition(
        Permission.AI_ASSET_WRITE, "管理 AI 资产", "AI Hub", "创建、修改及发布 AI 资产", False
    ),
    PermissionDefinition(
        Permission.AI_CAPABILITY_READ, "查看 AI 能力", "AI Hub", "读取 AI Capability", False
    ),
    PermissionDefinition(
        Permission.AI_CAPABILITY_PUBLISH, "发布 AI 能力", "AI Hub", "发布 AI Capability", False
    ),
    PermissionDefinition(
        Permission.AI_RESOURCE_READ, "查看 AI 资源", "AI Hub", "读取模型及连接资源", False
    ),
    PermissionDefinition(
        Permission.AI_RESOURCE_WRITE, "管理 AI 资源", "AI Hub", "创建及修改 AI 资源", False
    ),
    PermissionDefinition(
        Permission.AI_RUN_READ, "查看 AI Run", "AI Hub", "读取 AI Run 及结果", False
    ),
    PermissionDefinition(
        Permission.AI_RUN_SUBMIT, "提交 AI Run", "AI Hub", "提交 AI 执行任务", False
    ),
    PermissionDefinition(
        Permission.AI_RUN_CANCEL, "取消 AI Run", "AI Hub", "取消 AI 执行任务", False
    ),
    PermissionDefinition(
        Permission.AI_SCENE_READ, "查看 AI 场景", "AI Hub", "读取业务 AI 场景与绑定", False
    ),
    PermissionDefinition(
        Permission.AI_SCENE_BIND, "配置 AI 绑定", "AI Hub", "绑定场景与正式 Capability", True
    ),
    PermissionDefinition(
        Permission.AI_SCENE_EXECUTE, "执行 AI 场景", "AI Hub", "通过场景执行 AI 能力", False
    ),
    PermissionDefinition(
        Permission.AI_CANDIDATE_READ, "查看 AI 候选", "AI Hub", "读取业务候选结果与溯源", False
    ),
    PermissionDefinition(
        Permission.AI_CANDIDATE_ADOPT, "采用 AI 候选", "AI Hub", "采用或拒绝候选结果", True
    ),
    PermissionDefinition(
        Permission.AI_EVAL_READ, "查看评测", "AI Hub", "读取数据集、评测器与评测结果", False
    ),
    PermissionDefinition(
        Permission.AI_EVAL_WRITE, "管理评测资产", "AI Hub", "创建数据集、版本与评测器", False
    ),
    PermissionDefinition(
        Permission.AI_EVAL_RUN, "运行评测实验", "AI Hub", "创建、取消与查询评测实验", False
    ),
    PermissionDefinition(
        Permission.AI_EVAL_REVIEW, "人工评价", "AI Hub", "对评测结果提交人工通过/不通过", False
    ),
    PermissionDefinition(
        Permission.AI_QUALITY_READ, "查看质量门禁", "AI Hub", "读取质量策略与检查结果", False
    ),
    PermissionDefinition(
        Permission.AI_QUALITY_MANAGE, "管理质量门禁", "AI Hub", "配置质量策略与阈值", True
    ),
    PermissionDefinition(
        Permission.AI_FEEDBACK_WRITE, "提交 AI 反馈", "AI Hub", "提交业务侧 AI 结果反馈", False
    ),
    PermissionDefinition(
        Permission.AI_BUILDER_USE,
        "使用 AI Builder",
        "AI Hub",
        "使用系统 AI Builder 构建与调试 AI 资产",
        True,
    ),
    PermissionDefinition(
        Permission.AI_NETWORK_PRIVATE,
        "访问内网资源",
        "AI Hub",
        "允许 AI 资源访问内网/回环地址（SSRF 白名单）",
        True,
    ),
)

PERMISSION_BY_CODE = {definition.code: definition for definition in PERMISSION_DEFINITIONS}
if set(PERMISSION_BY_CODE) != set(Permission):
    raise RuntimeError("Permission metadata must cover the permission catalog")
