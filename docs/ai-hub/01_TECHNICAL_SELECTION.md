# VERIX AI Hub — 技术选型与 PoC 决策基线

> 版本：V1.0 | 2026-12-09 | 状态：优先验证方案已确认，最终 ADR 待 Batch 01。
> 本文记录既有技术选型讨论，不代表已安装、实测或完成许可证审查。所有原生功能以实际锁定的版本为准。

## 1. 决策摘要

优先验证 **Agno + AgentOS + OpenSandbox**。一个主 AI 框架加一个必要安全执行项目，复用 VERIX 已有认证、权限、数据库、文件存储、任务队列及日志能力。独立模型网关、额外评测服务、复杂运行平台均不是默认依赖。

不先确定 VERIX 后端语言或服务拓扑。若现有技术栈不能直接嵌入 Agno，可评估 AgentOS 内部服务模式；对比同语言方案及新增服务的成本。PoC 通过才可建议正式采用，不能直接开始 V1 实施。

## 2. 候选及选择理由

| 候选 | 优势（文档层面） | 主要验证风险 | 决策 |
|---|---|---|---|
| Agno + AgentOS | 综合 Agent/Workflow、Skills、组件配置、运行 API、会话、任务与评测观测 | 动态组件及版本、恢复语义、权限扩展、工具安全、部署许可 | 首选 PoC |
| Mastra | TypeScript 综合框架；Agent、Workflow、Workspace、Skills、评测观测 | 动态 Editor/Builder 功能可能涉及企业许可；确认实际 TS 技术栈 | TS 优先替代候选 |
| LangChain + LangGraph + Deep Agents | Agent Harness、技能、文件、图运行与 Checkpoint，定制能力较高 | 资产治理、运行服务等可能需要额外适配，实际持久化及许可 | Python 优先替代候选 |
| Pydantic AI | 结构化输出、类型约束、工具与评测 | 平台管理能力及恢复机制需补充验证 | 专项备选 |
| Google ADK | Agent、工作流、评测 | 动态管理、模型适配与部署匹配 | 备选 |
| Microsoft Agent Framework | .NET/Python Agent、工作流 | 与实际技术栈、动态资产和许可匹配 | .NET 时重点考察 |
| Dify | 应用、工作流、RAG、模型管理平台 | 平台耦合、额外部署及多租户许可条件 | 暂不作为核心 |

选择顺序并非排名或实测得分。优先匹配实际技术栈，避免为了复用少量功能引入第二套运行平台。若首选关键门禁失败，先检查官方现有扩展和小范围适配；再选最合适的备选做针对性验证，不默认同时部署三套框架。

## 3. 复用矩阵（待实测）

| VERIX 逻辑职责 | 首选复用 | VERIX 需保留的责任 | Batch 01 验证 |
|---|---|---|---|
| Agent / Workflow | Agno 原生执行 | 统一执行契约和 Provider | 实际模型、工作流、结构化输出 |
| Agent / Workflow 组件版本 | Components API、Registry（若锁定版本提供） | 资产标识、发布与跨资产依赖 | 草稿/正式版本、无重启动态加载、版本固定 |
| Skill | Agno Skills / 开放规范 | 版本与授权、包校验 | 标准包、两个 Agent 复用、按需读取 |
| Tool / MCP | 框架原生 Tool、MCP SDK、HTTP 客户端 | 调用权限、风险、幂等、输入校验 | 配置驱动、内部 MCP、真实调用、越权拒绝 |
| AI Builder | 原生 Agent + Tool calling | 专用草稿管理工具、构建技能、发布授权 | 自然语言产生持久草稿并实际验证 |
| Session / Context / Workspace | 原生会话、状态、文件能力 | 业务上下文与数据隔离 | 真实会话/状态隔离、读取边界 |
| Run / 调度 / Checkpoint | AgentOS 或已有任务设施 | 稳定 Run ID、正式状态和安全恢复策略 | 异步、超时、取消、Worker 重启、幂等 |
| 模型 | Agno 模型适配 | Model Profile、授权与预算 | 真实模型调用、结构化输出、密钥保护 |
| 沙箱 | OpenSandbox | 安全策略、受控资源及产物关联 | 真实隔离、网络/文件/资源限制、清理 |
| Eval / Trace | 原生评测和 Tracing、已有基础设施 | 专业评测、Release Gate、Run 关联 | 正反例、真实 Trace、失败门禁 |
| 业务集成 | VERIX 现有业务服务 | Scene、Binding、Context、Output | 稳定契约与真实业务服务可达性 |

不得把上述目标能力描述为已经证实的原生实现。特别是组件版本覆盖不等于六类资产统一治理；后台任务不等于所有动态版本及任意步骤均可恢复；框架自带权限不等于 VERIX 权限；普通容器不等于安全沙箱。

## 4. 依赖引入原则

| 依赖 | 当前策略 |
|---|---|
| Agno / AgentOS | 首选，核实是否同包/同版本，避免重复安装及部署 |
| OpenSandbox | 优先验证，明确隔离后端和运行环境；不默认 Kubernetes |
| LiteLLM | 只有原生模型适配不足以满足明确的协议/路由/预算需求时引入 |
| Langfuse / Phoenix | 原生观测评测不足时择一，不默认部署 |
| DeepEval | 专项评测缺口时引入 |
| Playwright | 真实 UI 自动化需求出现时考虑，不是 Batch 01 必需 |
| MCP SDK | 主框架已有能力优先；内部 MCP Client 属于 V1 |
| A2A、Codex/WorkBuddy SDK | 暂缓，不安装 |

## 5. 可替换设计及 PoC 边界

稳定层拥有 Capability ID/版本与 Schema、资产 ID/版本、Run ID、授权上下文及结果契约。Provider 映射原生组件与执行结果；支持 execute、inspect、stream、cancel、resume 等实际能力，不能强制所有 Provider 具备全部功能。按能力声明拒绝不支持的操作。

PoC 至少用一个真实 Agno 执行和另一个真实兼容执行路径（例如复用已有模型 SDK 的 Direct LLM）完成相同输入输出契约下的切换，业务调用代码不变。切换后还需验证原任务仍绑定原 Provider 与版本；不要求引入第二套完整 Agent 框架，也不声称复杂 Agent/Workflow/Checkpoint 无损迁移。保留原生定义、标准 Skill 包、Schema、版本/运行引用及迁移说明；不设计万能 DSL。

## 6. 技术选型门禁

- 许可证：检查精确依赖版本及相关组件许可（尤其控制面、企业目录、分发与多租户条款）；记录许可证文件路径和来源，不凭 README 徽章判断。Agno/OpenSandbox 历史调研为 Apache-2.0 候选，仍以锁定版本实际许可证为准。
- 安全：实际身份与项目隔离、沙箱隔离、凭据保护、禁止绕过执行策略；不能以框架默认配置代替测试。
- 动态配置：正式版本不可被草稿覆盖，依赖锁定；检查无重启生效及资源停用对旧版本的影响。
- 可靠性：测量重启后的状态及副作用；不支持幂等的写入发生未知结果时禁止盲目重试。
- 部署：识别现有环境、依赖数量、数据库兼容性、资源、隔离和运维成本，不默认独立服务或共享数据库。
- 复用：记录 native/config/adapter/custom/unsupported，每项附版本及证据；不得用理论功能覆盖率替代代码复用率。
- 真实能力：模型、Tool、Skill、Workflow、Builder、版本、异步、安全沙箱、评测及 Provider 切换须有实际运行证据。缺环境标 BLOCKED，不得标 PASS。

## 7. 官方入口（历史调研参考，Batch 01 重新核实）

| 项目 | 源码 | 文档 |
|---|---|---|
| Agno | https://github.com/agno-agi/agno | https://docs.agno.com/ |
| AgentOS | 同 Agno 仓库，核实选中版本 | https://docs.agno.com/agent-os/introduction |
| OpenSandbox | https://github.com/opensandbox-group/OpenSandbox | https://open-sandbox.ai/ |
| Mastra | https://github.com/mastra-ai/mastra | https://mastra.ai/docs |
| Deep Agents | https://github.com/langchain-ai/deepagents | https://docs.langchain.com/oss/python/deepagents/overview |
| LangGraph | https://github.com/langchain-ai/langgraph | https://docs.langchain.com/oss/python/langgraph/overview |
| Pydantic AI | https://github.com/pydantic/pydantic-ai | https://ai.pydantic.dev/ |
| Google ADK | https://github.com/google/adk-python | https://google.github.io/adk-docs/ |
| Microsoft Agent Framework | https://github.com/microsoft/agent-framework | https://learn.microsoft.com/agent-framework/ |
| Dify | https://github.com/langgenius/dify | https://docs.dify.ai/ |
| LiteLLM | https://github.com/BerriAI/litellm | https://docs.litellm.ai/ |
| Agent Skills | https://github.com/agentskills/agentskills | https://agentskills.io/specification |
| MCP | https://github.com/modelcontextprotocol | https://modelcontextprotocol.io/ |
| Langfuse | https://github.com/langfuse/langfuse | https://langfuse.com/docs |
| Phoenix | https://github.com/Arize-ai/phoenix | https://arize.com/docs/phoenix |
| DeepEval | https://github.com/confident-ai/deepeval | https://deepeval.com/docs/getting-started |
| OpenTelemetry | https://github.com/open-telemetry | https://opentelemetry.io/ |

## 8. ADR 交付要求

记录选定项目、精确版本及来源、许可核查、实际架构（嵌入/内部服务）、部署与配置、复用矩阵、PoC 证据、差距/替代方案、迁移与回退、风险及必要自研范围。给出 ADOPT / CONDITIONAL / REJECT / BLOCKED 建议，并列出不能进入 Batch 02 的条件。正式技术选型由用户验收决定，Codex 不自动推进。
