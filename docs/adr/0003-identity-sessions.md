# ADR-0003 · 同源浏览器认证与可撤销会话

状态为 Proposed，随 P05-01 提交维护者复核。记录日期为 2026-11-30。

## 上下文与可选方案

VERIX 通过 Vite 或 Nginx 为浏览器和 API 提供同一入口。登录需要支持页面刷新、跨标签页操作、即时撤销和后续企业身份源接入。纯无状态 JWT 在有效期内需要额外撤销设施。此批次用已有 PostgreSQL 作为会话权威记录，采用短期 Bearer Token 配合不透明刷新令牌。

## 决策与影响

- PyJWT 以 HS256 签发最长 5 分钟的 Access Token，验证时固定算法和签发者、受众，并要求主体、会话 ID、签发时间、过期时间、Token ID 及用途字段。服务端对受保护请求查询 PostgreSQL，确认用户启用且会话有效。数据库查询是即时撤销的代价。
- 由环境注入独立的 32 字节随机签名密钥，使用十六进制编码。生产使用受控 Secret Manager，在同一信任边界内向所有认证实例注入同一密钥。当前采用单密钥，轮换需要协调替换，旧 Access Token 随即失效。有效刷新 Cookie 可以获取新签名的 Access Token。泄露处置还需撤销受影响的数据库会话。
- 刷新令牌使用标准库生成 32 字节随机值。PostgreSQL 保存 SHA-256 摘要及使用时间，按会话行锁串行轮换。生命周期为登录起 7 天，轮换不延长。旧令牌再次出现时撤销整个会话。已使用令牌保留至会话到期，以便检测重放。
- 浏览器将 Access Token 放在内存。HTTPS 使用 `__Host-verix_refresh`，设置 `Secure`、`HttpOnly`、`SameSite=Strict`、`Path=/`，由宿主域持有 Cookie。本地回环 HTTP 使用独立的开发 Cookie，保留 `Path=/` 以兼容 Vite 代理前缀。登录、刷新和退出要求严格匹配配置的 `Origin`，并携带 `X-Verix-CSRF: 1`。Cookie 会话端点使用同源请求，浏览器通过 Web Locks 串行化写 Cookie 的请求。
- 本地凭证使用 pwdlib 的 Argon2id。Redis 为规范化用户名和整个实例组发放登录额度。未知与禁用账号返回统一凭证错误，Redis 不可用时登录返回 503。已有会话校验和刷新依赖 PostgreSQL。
- 可信身份提供方完成 OIDC 校验及本地用户映射后，可调用同一会话签发入口。账号绑定规则、OIDC 回调和企业 IdP 集成随独立授权设计。

## 验证、迁移与回退

迁移 `0002_identity` 增加三张认证表，并依赖现有 AsyncSession 生命周期。降级会删除认证数据，须按项目规则单独批准。生产 TLS 终止、Secrets 注入、轮换演练和会话清理策略纳入发布验收。 [异步数据库 ADR](0002-async-postgres.md) · [批次验证](../progress/p05-01.md)

轮换策略和浏览器协调参考官方资料。 [RFC 9700](https://www.rfc-editor.org/rfc/rfc9700.html#section-4.14.2) · [PyJWT API](https://pyjwt.readthedocs.io/en/stable/api.html) · [Web Locks](https://developer.mozilla.org/en-US/docs/Web/API/Web_Locks_API)
