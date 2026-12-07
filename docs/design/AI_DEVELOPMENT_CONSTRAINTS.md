# VERIX Frontend AI Development Constraints

1. 一次只执行一个已授权批次；未验收不得进入下一阶段。
2. 以真实后端 OpenAPI 契约为准；不得新增后端字段、接口、Mock 成功或虚假入口。
3. 不修改已验收登录页、认证、权限与安全策略；如发现管理员锁定/越权风险，记录阻塞，不自行放宽。
4. 颜色、间距、圆角、动效、Surface 使用语义 Token；业务页面不得硬编码品牌色或自建主题。
5. 新增组件先查现有组件；确需新增时登记 JSON、文档、测试和开发预览。
6. 后端权限是最终授权依据；前端 `RequireAuth`/`RequirePermission` 只改善体验；每个操作独立检查权限并处理后端 403。
7. 一次性凭据由 CSPRNG 生成，只提交 SHA-256 摘要；原码仅显示一次，禁止写入日志、URL 持久化或 localStorage。
8. 页面必须区分 loading、真实空数据、无权限、接口异常与未接入能力；不得用大面积空白或假数据填充。
9. 视觉变更前先取得预览确认；页面完成后运行适用 lint/typecheck/test/e2e/visual/build。
10. 保留用户未提交工作；不提交 `docs/frontend-v2/` 等未跟踪用户目录，除非明确授权。
