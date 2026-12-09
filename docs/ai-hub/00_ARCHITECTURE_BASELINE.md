# VERIX AI Hub 开发架构基线（设计 Phase 01–11）

> 文档状态：已确认设计与实施约束；技术组合待 Batch 01 PoC 验证  
> 日期：2026-12-09  
> 范围：全部十一阶段；第七阶段实际外部 AI 集成延期，当前仅启动 Batch 01。  
> 性质：讨论决策整理稿，不是现有代码说明、最终技术选型或实施完成证明。

## 0. 项目目标与实施原则

AI Hub 是 VERIX 的基础能力模块，而非独立聊天应用。底层保持通用 AI 架构，通过测试领域的专业 Agent、Skill、Tool、知识与评测增强专业性。

两个核心目标：

1. 灵活创建、配置、调试、发布 AI 能力，沉淀为可复用 AI 资产；支持自然语言对话构建，也支持手动配置、导入与衍生。
2. 业务侧通过稳定契约调用 AI 能力，获得结构化结果、文件、测试证据等产出，并由业务模块负责业务落地。

继承项目既有原则：复用 VERIX 用户、权限及业务服务；优先复用已有开源项目或成熟基础设施，可采用混合方案；长期支持国内外 AI 生态双向接入（Codex、WorkBuddy 等）；当前实际外部 AI 集成延期，仅保留合理扩展边界。

### 0.1 全局实施约束（已确认）

| ID | 约束 | 实施含义 |
|---|---|---|
| C-01 | 可插拔与技术可替换 | 稳定 VERIX 领域契约，底层框架通过 Adapter/Provider 接入；允许并存、受控切换和回退。 |
| C-02 | 后端优先，前端单独设计 | 当前实现非前端能力；AI Studio 等前端布局、编辑器和业务组件作为未来设计输入，不是当前交付要求。 |
| C-03 | 最少代码实现 | 优先复用现有实现与配置，保持薄管理层、薄适配层；避免提前引入抽象、重复存储、微服务及复杂插件框架。 |
| C-04 | 不从零重建成熟能力 | 先调查已有 VERIX 模块与开源项目，再决定嵌入、集成、扩展或少量自研；无合适方案时记录理由。 |

新增约束已确认，不推翻 Phase 01–06 的逻辑架构。原阶段 P0/P1/P2 仅作设计历史参考，当前 V1 范围以本文 Phase 09、Phase 11 及 02_IMPLEMENTATION_RULES.md 为准；当前实际任务仅以 03_BATCH_01_POC.md 为准。后续批次不得提前实施。

### 0.2 架构不变量与可替换边界

VERIX 所拥有的稳定契约：资产标识与版本、Capability 输入输出、Business Scene 契约、调用及授权策略、Run 与产出关联、审计及业务溯源。

可替换实现：模型网关、Agent/Workflow 执行器、MCP 客户端、沙箱、浏览器、队列、知识检索、评测与观测基础设施、外部 AI 提供方。避免将供应商 SDK 或框架专有对象泄漏到业务层。

- 运行时可配置切换与进程内热加载不是同一概念；第一版不要求任意代码动态装卸。
- 新 Run 可选择已注册的新适配器；既有 Run 锁定执行器、版本、状态格式及资源策略。旧执行器需保留至任务结束，或显式迁移/终止后重启任务。
- 对框架专有 Workflow、Checkpoint 等不保证无损迁移；通过能力声明、导出契约、迁移测试、兼容性评测及回退方案降低替换成本。
- 禁用存在安全风险的资源可覆盖历史发布快照的执行许可；不能因版本锁定绕过实时授权。
- 如果 AI Hub 暂停或未配置，业务核心功能应可继续非 AI 操作；AI 入口返回明确不可用状态。AI Hub 可独立部署是未来选项，并非当前强制要求。

## 1. 整体架构

```mermaid
flowchart TD
    B[VERIX 业务模块 / 外部 AI / 开发调试入口] <--> I[Business Integration / Execution API]
    I <--> C[Capability Center]
    C --> A[Asset Center]
    S[AI Studio / AI Builder] --> A
    S --> C
    I --> R[AI Runtime Core]
    R --> C
    R --> A
    R --> P[Adapter / Provider]
    P --> F[Agent / Workflow / Direct LLM / External Executor]
    F --> T[Tool Executor / Skill Loader / Context Manager]
    R --> RC[Resource Center / Resolver]
    T --> RC
    RC --> X[模型 / MCP / Connector / Sandbox / Browser / Secrets]
    T --> D[VERIX Domain Services]
    R --> O[Run / Event / Artifact / Evaluation / Observability]
```

图中是逻辑职责，不是独立服务清单。具体实现应合并可复用能力，尽量使用既有部署结构。

---

## 2. Phase 01 — AI 能力定义与分类（已确认）

### 2.1 三层概念

| 概念 | 职责 |
|---|---|
| AI Resource | 模型服务、运行环境、外部连接等基础资源。 |
| AI Asset | 可独立管理、复用、组合及版本化的构建单元。 |
| AI Capability | 面向业务、用户及外部系统的轻量发布和调用契约。 |

Capability 不是另一套 Agent 构建体系；通过引用资产及执行实现，为使用方提供稳定入口。

### 2.2 六类核心资产

| 类型 | 职责 | 示例 |
|---|---|---|
| Agent | 自主决策、目标理解及任务执行，组合其他资产 | 测试设计 Agent |
| Skill | 专业方法、指令、脚本与参考资源 | 边界值分析 |
| Tool | 可调用操作或系统接口 | 查询需求、发送 HTTP 请求 |
| Workflow | 定义执行流程与节点编排 | 需求解析→用例生成→审核 |
| Prompt | 参数化、可复用指令模板 | 缺陷描述规范化 |
| Knowledge Base | 可检索知识及来源 | 企业测试规范 |

采用开放生态兼容方向：Skill 兼容 Agent Skills（SKILL.md、scripts、references、assets 等）；Tool 支持 MCP、API、原生函数等。不将 Skill 等同于 Prompt，不将 RAG 单列为执行类型；知识检索可用于各种执行方式。

### 2.3 Capability

完整能力包含：稳定 ID、名称及描述、版本、输入输出 Schema、执行实现引用、参数映射、权限及运行策略、发布状态、依赖快照。

执行类型：Direct LLM、Tool、Agent、Workflow、External。简单任务采用简单执行方式；复杂任务按需引入自主决策或编排。

资产以可引用的依赖关系组合，而非固定层级；Agent 可以复用 Skills、Tools、Prompts、Knowledge、其他 Agent 或 Workflow；正式业务仅依赖 Capability 契约。

**阶段决策（7 项）：** 三层概念、六类资产、统一调用契约、可组合复用、通用底层+测试增强、开放生态、统一 VERIX 权限。

---

## 3. Phase 02 — AI 资产模型与生命周期（已确认）

### 3.1 逻辑管理中心及统一基础模型

Capability Center（发布与消费）、Asset Center（创建与复用）、Resource Center（资源管理）是逻辑模块。

统一资产属性：Asset ID、Name、Identifier、Type、Description、Domain、Tags、Owner、Scope、Source、Version、Status、Dependencies、Permissions、Metadata、Audit。各类型扩展自己的配置与校验契约，不要求全部存入无结构 JSON。

| 类型 | 专属配置 |
|---|---|
| Agent | 角色、目标、模型方案、指令、Skill/Tool/Knowledge/子 Agent 引用、上下文与执行策略、预算和安全策略。 |
| Skill | SKILL.md 与资源包、脚本、参考文件、声明依赖、适用范围。 |
| Tool | MCP/HTTP/Function/Script/VERIX/External 类型、输入输出 Schema、连接或执行配置、超时、权限、风险及副作用。 |
| Workflow | 节点、边、变量映射、条件、并行、循环限制、人工审核、子流程。 |
| Prompt | 模板、变量类型、消息角色、输出结构、默认值及版本。 |
| Knowledge | 数据源、解析分块、索引、检索排序、访问权限、更新策略、来源追踪。 |

### 3.2 依赖、来源与共享

- 正向查询依赖，反向查询受影响资产；防止无约束循环调用。
- 来源：System、Custom、AI Generated、Imported、External、Derived。导入后由 VERIX 维护；外部引用由提供方维护，无法锁定版本时标明风险。
- 共享范围：平台、组织、项目、个人，实际映射至 VERIX 已有模型；范围不等于授权。
- 业务数据由业务领域维护，Knowledge 只负责授权知识接入、索引和检索。

### 3.3 生命周期及版本

```mermaid
stateDiagram-v2
    [*] --> Draft
    Draft --> Validating
    Validating --> Draft: 验证失败
    Validating --> Ready: 验证通过
    Ready --> Published: 授权发布
    Published --> Deprecated
    Deprecated --> Archived
```

启用状态 Enabled/Disabled 与生命周期分离。发布版本不可直接修改；修改创建新草稿及新版本。建议语义化版本，但 AI 行为改变必须由实际评测判断，不能仅靠版本号。

正式发布时锁定资产依赖及配置方案版本，形成快照。模型实际标识、动态资源变更和知识数据版本应记录；外部服务与模型输出不保证完全可复现。

资产发布允许稳定引用；Capability 发布允许正式调用。一个资产可支持多个契约兼容的 Capability；一键发布仅简化操作，不省略校验与授权。

### 3.4 创建方式与工具风险

四种统一创建方式：AI 对话、手动、导入、复制衍生。AI Builder Agent 通过受控系统 Tool 创建和修改授权草稿，不能自行提升权限或绕过发布审批。

| 风险 | 默认策略 | 示例 |
|---|---|---|
| R0 | 授权后执行 | 只读查询 |
| R1 | 按授权策略执行 | 创建草稿 |
| R2 | 审批或显式授权 | 批量修改正式数据 |
| R3 | 默认禁止，特殊授权须独立控制 | 危险或高权限操作 |

风险须结合实际目标、环境及参数判定；资产引用不等于工具授权。

**阶段决策（10 项）：** 统一模型、依赖管理、四种创建方式、AI Builder、生命周期、版本与依赖锁定、来源管理、共享与权限、工具风险控制、资产与能力独立发布。

---

## 4. Phase 03 — AI 基础资源与运行环境（已确认）

### 4.1 资源中心

| 组件 | 职责 |
|---|---|
| Model Center | 管理 Provider、Connection、Model、Model Profile。 |
| Model Gateway | 协议适配、路由、降级、限流、用量、请求追踪。 |
| MCP Center | Server 注册、连接验证、能力发现、选择性工具导入、变更与停用。 |
| Connection Center | HTTP、数据库、Git、存储、浏览器、外部 AI、知识源等连接。 |
| Secret Management | 加密存储、凭据引用、轮换、最小权限、脱敏与审计。 |
| Execution Environment | 原生、沙箱、浏览器、远程运行环境。 |
| Resource Management | 模型、执行、并发、存储、工具配额与安全策略。 |
| Resource Resolver | 运行时解析引用、版本、兼容性、权限、配额与环境。 |

### 4.2 模型与 MCP

Model Profile 定义可用模型、默认参数、路由和降级策略。支持 Fixed、Profile、Auto 三种选择模式；默认受控 Profile，评测优先 Fixed。能力描述涵盖文本、推理、工具调用、结构化输出、视觉、Embedding、Reranking、Streaming、上下文及输出限制；通过供应商声明和实际探测维护。降级必须满足能力、质量及数据策略，并记录实际模型。

MCP Server 是 Resource，经注册的 MCP Tool 是 Asset。支持远程 MCP 与受控托管 MCP；发现 Tools、Resources、Prompts，不自动授予整个 Server 的权限。VERIX 既可作为 MCP Client 调用外部工具，也可作为 MCP Server 开放授权业务工具与能力，具体客户端兼容性留 Phase 07 验证。

### 4.3 凭据、执行环境与安全

资产仅保存凭据引用；真实凭据由可信网关、连接器或受控执行器按授权获取，默认不进入模型上下文、普通日志或任意脚本。优先复用现有安全存储。

Execution Profile：Runtime Type、Image/Environment、CPU、Memory、Timeout、Network Policy、Filesystem Policy、Credential Policy、Artifact Policy、Session Policy、Isolation Policy。

Native Runtime 执行可信内置逻辑；Sandbox 执行不可信脚本与托管 MCP；Browser 支持 UI 自动化；Remote 支持远程节点或外部执行器。逻辑类型不等于四套基础设施。普通容器不自动等于安全沙箱；默认禁止宿主文件、Docker Socket、跨项目工作区、未经授权的网络和长期凭据访问。

运行流程：解析配置 → 分配隔离环境 → 装载授权数据与脚本 → 执行并记录 → 收集产物 → 清理并撤销临时授权。

发布锁定 Model/Execution Profile、Tool 接口及权限要求；凭据轮换、实际节点及不改变语义或安全边界的运维配置可动态解析并审计。影响模型语义、接口或安全边界的变更需要新版本。

实际权限 = 调用者业务/受托权限 ∩ Capability 授权 ∩ Agent/Tool 声明 ∩ 资源安全策略。

### 4.4 原阶段建设优先级

P0：模型连接与网关、Model Profile、MCP 注册发现、基础 HTTP、凭据、受控沙箱与 Execution Profile、资源解析与权限、基础超时限流记录。

P1：模型降级、浏览器专用环境、MCP 变更检测、数据库/Git Connector、预算、轮换与健康检查。

P2：智能路由、远程与分布式节点、弹性调度、高级成本及隔离治理。

历史讨论候选：LiteLLM、OpenSandbox、gVisor、Kata Containers、Playwright、官方 MCP SDK。仅作为待评估候选，不是最终选型；具体能力、许可证、维护、安全及部署适配需 Phase 10 验证。

**阶段决策（13 项）：** 统一资源中心、模型分层、独立网关、MCP/Tool 分离、双向 MCP、连接中心、凭据管理、四类运行环境、Execution Profile、资源解析、版本与动态绑定、治理及权限、开源复用与分阶段实施。

---

## 5. Phase 04 — AI 能力构建与调试（已确认；前端实施延后）

### 5.1 AI Studio 与 Workspace

AI Studio 是统一能力开发入口，逻辑组成：AI Builder、Asset Editor、Asset Explorer、Workflow Builder、Playground、Debugger、Validation、Publisher。

Studio Workspace 管理 Conversation、Working Set、Draft、Checkpoint、Change Set、Test Run、Validation Result、Release Plan。对话、手动、导入、模板模式操作同一份草稿；并发编辑检测版本冲突。

前端概念：资产/文件导航、配置及代码编辑区、AI Builder 对话区、底部调试区、保存运行发布工具栏；六类资产专用编辑器、可视化 Workflow 编排。根据本轮新约束，保留这些产品需求，当前不实现页面、组件或前端设计稿。

### 5.2 AI Builder Agent

内置系统级 Agent，使用可信初始化机制提供构建 Prompt、Skills、Tools 与模型方案。遵循 Reuse First / Create When Needed。

建议工具：search_assets、read_asset、create_asset、update_asset、list_resources、resolve_dependencies、read_file、write_file、execute_code、validate_asset、run_asset、run_evaluation、prepare_release。

完整流程：理解目标 → 搜索复用 → 设计组合 → 创建草稿/文件 → 结构与安全校验 → 实际调试 → 有界修复 → 变更报告 → 用户授权发布。

Builder 不能直接提升权限、读取凭据原文、修改正式安全规则或未经授权发布。自动优化不得擅自删减失败样本或降低评测门槛；达到预算停止并报告未完成问题。

### 5.3 调试、测试与发布

- Workspace Checkpoint 恢复草稿，Change Set 支持差异查看、接受、拒绝及变更记录；恢复不撤销外部副作用。
- Playground 支持 Chat、Structured、Batch 模式，与正式 Runtime 共用核心执行机制，区别在于草稿版本、权限及隔离策略。
- Debugger 展示模型调用、Prompt、Skill、Tool、Knowledge、Workflow 节点、运行环境及产物；记录可观测执行信息，不依赖模型私有思维链。支持受控 Mock、重试、版本对比、取消及后续重放。
- Test Suite：Schema、功能、工具调用、质量、安全、回归、性能测试；组合确定性断言、人工评分、语义及模型评测。
- Release Gate：配置、依赖、资源兼容性、安全、输入输出契约、测试质量门槛、发布授权。多个资产按依赖发布，未完整成功时不开放 Capability；保持可恢复记录。

### 5.4 原阶段建设优先级与本轮调整

原 P0：Builder、Workspace、Agent/Skill/Tool/Prompt 编辑、基础 Workflow、Playground、Debugger、Publisher。原 P1：完整可视化编排、Checkpoint、Knowledge Editor、批量评测与自动优化。原 P2：多人协作及高级调试。

本轮约束：仅实现上述非前端契约、服务及必要的数据/运行机制；通过 API、CLI（若已有）与自动化测试验证。前端编辑器及工作台暂缓；P0 保留最小变更记录、单样本验证及必要安全检查。

**阶段决策（14 项）：** Studio、统一构建模式、Builder、优先复用、Workspace、工作台布局、专用编辑器、变更及 Checkpoint、Playground、Debugger、Test Suite、受控优化、Release Gate、分阶段闭环。

---

## 6. Phase 05 — AI Runtime 统一执行引擎（已确认）

### 6.1 运行领域及组件

| 对象 | 说明 |
|---|---|
| Session | 可选的多轮交互及会话上下文。 |
| Run | 一次完整能力执行，支持父子 Run。 |
| Step | 模型、工具、工作流节点等执行步骤。 |
| Attempt | Run 或 Step 的执行尝试。 |
| Event | 状态变化、输出及运行事件。 |
| Artifact | 结构化产物、文件、截图、报告及证据。 |

Runtime Core 统一 Execution API、执行计划、状态、调度与产出；执行器类型包括 Direct LLM、Agent、Workflow、Tool、External。共享 Skill Loader、Tool Executor、Context Manager、Resource Resolver、Policy Engine、Event Manager、Artifact Manager、Run State Manager。优先复用框架能力而非重建等价模块。

### 6.2 执行契约（概念示例）

```json
{
  "capability": {"id": "test-case-generation", "version": "1.2.0"},
  "input": {"requirement": "用户登录功能需求", "testTypes": ["functional", "boundary"]},
  "context": {"projectId": "project-001", "requirementId": "REQ-001"},
  "options": {"responseMode": "async", "timeoutSeconds": 300},
  "idempotencyKey": "request-001"
}
```

```json
{
  "runId": "run-001",
  "status": "succeeded",
  "capabilityVersion": "1.2.0",
  "output": {"testCases": [], "coverageAnalysis": {}, "risks": []},
  "artifacts": [],
  "usage": {"inputTokens": 3200, "outputTokens": 1800, "toolCalls": 2, "durationMs": 12800},
  "traceId": "trace-001"
}
```

示例仅说明字段组织。调用身份来自可信认证上下文，projectId 必须授权校验；真正输出满足 Capability Schema。

Sync、Async、Streaming 共用 Run，区别是结果交付。同步等待超时可返回既有 Run ID，避免重复执行。正式业务解析发布快照，调试允许授权草稿快照。

运行过程：接收并授权 → 解析发布版本 → 构建 Context → 解析资源 → 选择执行器 → 持续记录步骤 → 验证输出 → 保存并通知。

### 6.3 Agent、Skill、Tool、Workflow

Agent：模型决策、解析动作、执行 Tool 或按需加载 Skill、迭代及验证结果；限制最大步数、工具调用、Token、成本、时长、嵌套深度、权限。支持 Single Agent、Supervisor、Handoff、Workflow Multi-Agent；第一版以 Single Agent 为主，子 Agent 不扩大授权。

Skill：渐进式加载（名称与描述 → SKILL.md → 参考资料与脚本）；支持自动发现、显式引用、必选与按需加载。Skill 不等于独立执行引擎，脚本必须进入受控 Tool/Sandbox 路径。

Tool：版本解析 → 输入校验 → 身份权限 → 风险/审批 → 环境与凭据 → Adapter → 输出校验及记录。结果包含 Tool Call ID、版本、状态、输出、错误、产物、耗时、副作用、Attempt。外部返回视为不可信数据，不能改变安全规则。审批绑定工具版本、目标、参数、身份和有效期；执行前重新校验，不占用 Worker 等待。

Workflow：通过节点与依赖控制执行路径；变量映射、条件、并行、超时、重试、Checkpoint、人工审核。第一版优先 DAG、顺序及条件、基础并行；高级循环与动态子流程后续增强。编辑画布不参与运行语义。

### 6.4 Context 与 Memory

System / Asset / Business / Session / Execution / Knowledge Context，由 Context Manager 进行权限过滤、按需加载、压缩与预算控制。可信身份、审批与凭据不依赖模型记忆。

Run Context 和 Session Memory 优先；Project/Agent Memory 后续建设。业务事实来自业务系统；未经授权不将敏感信息、推测或未验证结论写入长期记忆。

### 6.5 持久化调度、状态及恢复

任务模型支持优先级、并发限制、队列/执行超时、Lease/Heartbeat、取消、资源匹配、背压。第一版可共用 Worker 部署单元，复用既有队列；持久化必要状态。

状态：CREATED、QUEUED、RUNNING、WAITING、PAUSED、SUCCEEDED、FAILED、INCOMPLETE、CANCELLED、TIMED_OUT。WAITING reason 包括 APPROVAL_REQUIRED、USER_INPUT_REQUIRED、EXTERNAL_TASK、RETRY_BACKOFF。取消请求与真正停止分离；外部任务无法终止则标记真实或未知状态。

Runtime Checkpoint 与 Studio Checkpoint 分离：保存执行步骤、中间状态、变量、版本、审批及产物引用。只有框架支持安全恢复时才恢复对应位置；不保证任意 Agent 精确续跑。

重试：模型/网络暂时异常有限重试、退避；结构错误有限修复；权限/参数错误不盲目重试；预算耗尽保留部分产出。Run 级幂等键、Tool Call 稳定操作 ID、Attempt 记录相互区分。外部写入未知时核对真实状态或人工确认，不盲目重复。第三方不支持幂等时不承诺严格 exactly-once。

### 6.6 Event、Output 与 Artifact

标准事件示例：run.created、run.started、step.started、model.started/completed、message.delta、skill.loaded、tool.started/completed、approval.required、checkpoint.saved、artifact.created、run.completed/failed/cancelled。事件含 ID、Run/Step ID、类型、时间、序列及数据；终态、审批及副作用事件持久化，增量 Token 可临时聚合。消费者去重。

Output 为最终契约结果；Artifact 为文件、报告、日志、截图、数据集及证据；Business Reference 为真实业务对象引用。运行成功与测试结果通过是两个维度。产物存储、权限及保留策略由 Runtime 与既有存储实现，业务负责解释消费。

### 6.7 Runtime Adapter

建议接口：Execute、Stream、Cancel、Inspect、Resume；能力声明包括执行、流式、工具集成、Checkpoint、恢复、取消、外部状态、多 Agent。并非每种 Adapter 都支持全部能力；不足时显式拒绝或限制。统一授权及工具策略必须可执行，不能接入绕过治理的高权限实现。

### 6.8 原阶段优先级与验收

P0：统一契约与运行模型、Direct LLM、Single Agent、基础 Workflow、Skill/Tool、Run/Session Context、异步/同步/流式、持久化及基础恢复取消、超时重试幂等、必要审批、事件及产物。

P1：Supervisor、External Adapter、高级 Workflow/节点恢复、Project Memory、高级调度。P2：动态多 Agent、分布式弹性、长期记忆、跨引擎高级恢复。

验收重点：同一能力通过调试及业务入口执行；依赖版本可追溯；真实 Skill/Tool 调用；长任务异步查询；Worker 异常后记录保留；不能绕过审批；重复请求不产生可控重复副作用；取消及超时清理；正式输出符合 Schema；Run 关联产出、日志及用量。

**阶段决策（15 项）：** 统一 Runtime、运行领域、执行契约、Agent、Skill、Tool、Workflow、Context、调度、状态、可靠恢复、事件、产物、适配器、分阶段建设。

---

## 7. Phase 06 — 业务集成与通信机制（已确认）

### 7.1 业务集成层

AI Hub 负责能力创建、运行及结果；业务领域拥有业务对象、规则、权限、事务及落地。Business Integration Layer 为逻辑连接层，不是新执行引擎。

| 组件 | 职责 |
|---|---|
| Business Scene | 业务声明稳定场景和契约。 |
| Capability Binding / Resolver | 按配置与权限选择已发布的能力版本。 |
| Capability Discovery | 发现兼容且授权的能力。 |
| Integration SDK | 内部统一调用及控制接口。 |
| Business Context Provider | 获取授权业务上下文。 |
| Business Tool Adapter | 将业务服务注册为 AI Tool。 |
| Output Mapping / Handler | 确定性映射与业务校验、落地。 |
| Business AI Task | 管理业务侧 AI 结果处理状态及关联。 |
| Event Integration | 异步事件、触发及可靠消费。 |
| AI Components | 后续统一前端交互与领域扩展（本轮延后）。 |

### 7.2 Scene、Binding 与 Discovery

Scene ID、Module、Name、Input/Output Schema、Contract Version、Context Provider、Output Handler、Execution Policy、Permission Policy、可选 Default Capability。

示例：requirement.analyze、requirement.testability、testcase.generate、testcase.review、testcase.optimize、defect.analyze、defect.duplicate、api.generate_cases、api.analyze_failure、ui.generate_script、ui.execute、testplan.generate、report.generate、quality.assess_risk。具体模块存在性待仓库核对。

项目级→组织级→平台级的建议默认优先级，适配现有权限模型。无适用配置可向下查找；已配置但因安全/权限/异常不可用时不能默认绕过。正式绑定锁定 Capability 版本，升级需兼容性验证和评测；绑定变化仅影响新 Run。

消费模式：默认绑定、用户单次选择、管理员长期配置。用户临时选择不改变默认绑定。Scene 推荐用于业务集成；通用任务仍可直接调用 Capability API。

### 7.3 SDK 与通信

逻辑接口：registerScene、listCapabilities、resolveBinding、executeScene、executeCapability、getRun、getOutput、subscribeEvents、cancelRun、respondToApproval、submitFeedback。

```typescript
// 伪代码，不代表 VERIX 已选技术栈
const run = await aiHub.executeScene({
  sceneId: "testcase.generate",
  input: { requirementId: "REQ-001", testTypes: ["functional", "boundary"] },
  context: { projectId: "project-001" },
  options: { responseMode: "async" },
  idempotencyKey: requestId
})
```

同进程优先 Application Service / Internal SDK；跨服务 REST/RPC；实时流 SSE 或既有流式机制；长任务 Run ID 查询；完成通知 Domain Event；外部回调受控 Webhook；外部 AI MCP/Open API。Run Store 是正式状态来源，通知丢失仍能查询和恢复。

### 7.4 Context Provider 与 Business Tools

Identity、Project、Object、Related、Environment、User、Domain Context。Initial、On-demand、Snapshot、Live 四类加载策略。业务提供真实数据，Runtime 组织模型输入；按权限、敏感信息、传输策略和容量过滤，记录业务版本，应用结果前检查是否过期。

业务 Tool 示例：requirement.search/get、testcase.search/get/create_draft/update、defect.search/create_draft、execution.get_result/start、report.get。业务模块注册契约、操作和风险，统一 Tool Executor 处理授权并调用 Domain Service。禁止 AI 直接操作 VERIX 业务数据库；外部测试库可在授权及隔离下通过 Connector 访问。

### 7.5 产出映射、消费与状态

AI Raw Output → Capability Output（解析、结构化、校验）→ Business Scene Output（映射及二次校验）→ Business Entity（授权业务落地）。符合 Scene 契约时直接消费；否则采用确定性字段/枚举/默认值映射。语义转换如需 AI 应定义为明确的运行步骤，不隐式调用模型。

业务生成或校验项目 ID、作者、编号、正式状态、时间等，不信任模型填充。Output Handler 执行字段及规则校验、去重、关联及版本检查、事务、幂等和反馈；已由 Tool 创建的实体通过引用处理，不再次创建。

消费模式：Suggest、Preview & Apply、Auto Draft、Auto Execute。默认建议人工预览应用；自动写入必须经显式策略授权。

业务处理状态与 Run 独立：NOT_STARTED、PENDING_REVIEW、APPLIED、PARTIALLY_APPLIED、APPLY_FAILED、REJECTED。Business AI Task 关联 Scene、Run、目标业务对象及输入版本、结果处理状态及业务结果，不重复实现执行状态机。

### 7.6 事件触发、溯源及反馈

支持手动、事件、定时及 API 触发；未经配置的自动触发默认关闭。记录触发来源、执行身份、条件、频率、预算、并发、权限；防止 AI 写回又触发自身。可靠事件使用 Correlation ID、Idempotency Key、按需 Transactional Outbox、消费者去重、状态核对及触发深度限制。复用既有事件基础设施，不强制消息集群。

溯源：业务对象关联来源需求版本、Capability 版本、Run、Artifact/批次、生成及人工修改记录。反馈：接受率、拒绝率、修改率、重复率、覆盖率、节省时间、缺陷发现情况；不直接等同质量，不默认用于训练或修改正式资产。

前端通用组件需求（延后）：AI Action Button、Capability Selector、Assistant Panel、Input Form、Run Progress、Result Viewer、Approval Dialog、Task History、Feedback。业务领域组件由业务模块提供，统一沿用 VERIX 设计系统。

### 7.7 端到端流程及验证场景

```mermaid
sequenceDiagram
    participant B as 业务模块
    participant I as 集成层
    participant R as AI Runtime
    participant T as 业务工具/资源
    B->>I: executeScene + 输入与幂等键
    I->>I: 授权、绑定、业务上下文
    I->>R: 已发布 Capability 快照
    R-->>B: Run ID（通过集成接口）
    R->>T: 授权工具与模型调用
    T-->>R: 结果及证据
    R-->>I: 状态事件与结构化结果
    I-->>B: 候选业务数据
    B->>B: 审核、校验、事务落地、溯源
    B-->>I: 反馈
```

双场景验证：A 测试用例生成（Agent+Skills、业务上下文、结构化产出、人工应用、溯源）；B API 测试执行（Agent/Workflow、Tool、沙箱、异步任务、测试结果与证据）。新增业务模块只需声明场景及契约、上下文与必要 Tool、Output Handler，后续接入前端通用组件。

原 P0：场景注册、发现、基础绑定、SDK、上下文、业务工具、映射、人工应用、Business AI Task、基础异步及幂等、前端组件、溯源。原 P1：多层绑定、自动草稿、事件触发、Assistant、反馈。原 P2：复杂自动化、跨业务协作及高级路由。

本轮调整：前端组件移出当前实施范围，通过后端接口验证预览与人工授权应用。两个验证场景需确认实际业务 API 与测试环境存在性。

**阶段决策（15 项）：** 业务集成层、Scene、Binding、Discovery、SDK、混合通信、Context Provider、Business Tools、Output Mapping、Business Action、Business AI Task、Event Integration、AI Components、溯源反馈、双场景验证。

---

## 8. Phase 07 — 第三方 AI 生态（设计保留，实施暂缓）

用户明确要求本阶段先留扩展口，不实际实现。下述均为长期架构方向，不是 V1 或 Batch 01 的新增功能清单。

### 8.1 方向及协议

- 外部 AI 消费 VERIX：发现和调用已发布 Capability，查询 Run，使用授权 Business Tools；长期优先于主动委托。
- VERIX 委托外部 Agent：经 External Runtime Adapter 执行任务，映射状态、事件、结果、产物；Provider 声明执行、流式、取消、恢复等真实支持能力。
- AI 资产双向互通：Import 将资产复制到 VERIX 管理；Reference 保留外部所有权、地址及可追溯版本。非标准 Agent/Workflow 不强求无损转换。
- 外部工具接入：内部 MCP Client、HTTP Tool 等仍是 V1；不要将它们和暂缓的对外 MCP Server 混淆。
- 长期协议：MCP（工具/资源/提示词）、REST/OpenAPI（通用接口）、Agent Skills（技能文件规范）、按需 A2A（Agent 间协作）。不自研专有协议。

### 8.2 对外开放与授权（未来）

VERIX MCP Server 可提供 list/describe/execute_capability、get_run、cancel_run、业务查询和草稿工具、资产查询和草稿管理；优先通用发现/调用工具，按需发布专用 Tool Schema。仅注册获准的操作，不自动开放所有业务 API。外部身份映射到真实 VERIX 用户或受托服务账号；授权范围取用户、客户端 scope、项目、Capability、Tool/资源策略交集；凭据可撤销并验证签发方、目标和有效期。不得共享长期管理员令牌。

Codex 可考察官方 CLI/SDK/App Server；WorkBuddy 可考察 MCP 连接器和托管 Agent 官方 API，具体版本、权限及费用待真实联调。禁止模拟桌面操作或逆向私有接口作为服务端集成方案。A2A 按需而非必选。

### 8.3 资产共享（未来）

Skill 标准目录 `SKILL.md` / `references/` / `scripts/` / `assets/`；VERIX 元数据独立。ZIP/Git 导入导出优先于自动双向同步。Tool 可借 MCP/OpenAPI 互通；Prompt 保留模板；Agent/Workflow 以原生配置及迁移适配为主；Knowledge 保留文件/数据源及 ACL；Capability 通过开放服务契约消费。导入时重新验证依赖、脚本、权限、接口及许可证。长期可通过标准 Skill + MCP 配置 + 目标客户端插件元数据形成 VERIX 接入包，不自研安装器或 Marketplace。

### 8.4 当前实施约束（覆盖原第七阶段 P0）

| 保留 | 不实现 |
|---|---|
| Runtime Provider 的合理扩展边界、稳定 Capability 与 Tool 契约 | External Runtime 的实际第三方实现、专用 Provider 注册产品功能 |
| 内部 MCP Client 与标准 Skill 兼容 | 对外 MCP Server、Codex/WorkBuddy SDK 集成、A2A |
| 普通资产导入导出能力 | 跨平台自动同步、插件打包、外部客户端联调 |

不创建空壳服务、空接口套件或暂不使用的专有 Adapter。第七阶段未要求实际接入验收，不能阻塞当前 V1。

---

## 9. Phase 08 — AI 评测与运行观测（已确认）

### 9.1 职责及数据所有权

Evaluation 判断产出质量；Observability 判断运行表现；Business Feedback 衡量业务采用与修改情况。Run 执行成功不等于业务应用成功或测试全部通过。评测调用真实 Runtime，不另建执行引擎。Dataset、Test Sample、Evaluator、Experiment、Evaluation Result 优先映射成熟项目对象或现有测试框架，不按概念机械建表。Evaluator 不新增为第七类 AI Asset。

Dataset 保存输入、参考答案/覆盖规则、评价标准、标签、来源及版本；可以来自系统预置、用户文件、授权的历史失败 Run 和业务反馈。回归需固定数据集与评测器版本，记录 Capability 版本、资产快照、实际模型及参数、环境；随机任务按需重复运行，报告样本数及波动。不得以模型自述覆盖率替代实际参考集合。

### 9.2 评测方法与质量门禁

| 评测方法 | 要求 |
|---|---|
| 确定性规则 | Schema、业务断言、枚举、代码校验优先 |
| 参考结果 | 参考规则、已知答案及覆盖场景对比 |
| LLM-as-a-Judge | 按需用于语义质量；独立版本、明确 rubric，结合人工校准 |
| 人工评测 | 关键及争议样本审核；后续可完善工作流 |

测试领域指标：结构合规率、需求/场景/边界覆盖、预期结果正确性、用例可执行性、重复率、无依据内容率、工具调用正确率、任务完成率、安全合规。各 Capability 按实际目标选用，指标需说明分母及判定规则；不默认固定综合评分或统一阈值。

Release Gate：结构、依赖、安全、权限与输入输出契约必须通过；领域质量、版本退化、延迟和成本阈值由能力负责人配置。评测失败不允许通过降低门槛、删样本或伪造通过修复。AI Builder 可读取失败记录，修改草稿并重新评测；不得自行修改正式基准或发布。自动优化后续增强。

### 9.3 运行观测

优先映射 Run→Trace、Step/Attempt→Span、模型/Tool/检索→子 Span、Event→事件/日志、Usage→指标、Evaluation Result→评分。保持 Run ID 与 Trace ID 关联，不复制完整运行记录。记录成功/失败/超时率、耗时及排队时间、模型标识、Token、工具调用、终止原因、资源及安全事件；成本未知应标记未知或估算，不能记为零。

优先采用 OpenTelemetry/兼容语义约定或主框架已有集成。正式 Run、业务数据及强制审计不依赖外部观测平台的可用性；非关键遥测可降级，必要安全审计不可持久化时阻止受影响敏感操作。日志、Trace 和评测数据必须遵循项目 ACL、敏感信息脱敏、最小化采集及保存策略；不记录私有思维链、密钥原文。

### 9.4 V1 与复用策略

V1：基础数据集、规则及 Schema 评测、版本回归、质量门禁、真实模型/工具执行追踪及 Run 关联、Token/耗时/异常。优先 Agno 原生 Evals/Tracing 和已有基础设施；Langfuse、Phoenix、DeepEval 按明确缺口引入。P1：语义评测、高级实验、业务反馈、自动优化、趋势；不开发评测 UI、自研评测引擎或 Trace 存储平台。

---

## 10. Phase 09 — 完整功能架构与范围收敛（已确认）

### 10.1 五个核心逻辑模块及业务集成层

```mermaid
flowchart TD
  B[VERIX 业务模块] <--> I[Business Integration: Scene / Binding / Context / Output]
  I <--> C[Asset & Capability]
  U[AI Builder 后端] --> C
  U --> R[AI Runtime]
  C --> R
  Q[Quality Center] <--> R
  R --> S[Resource Center]
  R --> P[Runtime Provider / Adapter]
  P --> A[主 AI 框架]
  A --> F[模型 / 沙箱 / 现有存储及任务设施]
  R --> D[VERIX Domain Services]
  P -.未来扩展.-> E[External Runtime]
```

| 功能模块 | 归并范围 | 实现方向 |
|---|---|---|
| Asset & Capability | 资产、版本、依赖、发布 | 原生定义与版本优先，VERIX 稳定领域标识及契约 |
| Resource Center | 模型、MCP、连接、Secret、执行配置 | 统一注册及授权；复用实际连接/密钥设施 |
| AI Builder | Workspace、对话构建、草稿、调试 | 系统 Agent + 少量专用 Skills/Tools，复用 Session/文件能力 |
| AI Runtime | 各类执行、上下文、调度、状态、事件及产物 | 主框架承担通用执行，VERIX 薄层治理 |
| Quality Center | Evaluation、Observability、Release Gate | 原生能力与规则优先 |
| Business Integration | Scene、Binding、SDK、Context、Tool、Output、业务任务 | VERIX 薄领域集成；业务服务拥有最终数据 |

逻辑模块不等于部署单元。优先沿用现有后端组织；若语言/安全隔离/运维需要，可独立运行执行 Worker/AgentOS 服务，通过稳定 API 集成。未核查真实技术栈，不锁定物理拓扑。

### 10.2 最小领域模型与数据所有权

VERIX 掌握 Asset ID/版本及原生定义引用、Capability/Release 契约与快照、授权关系、Run 稳定 ID 与正式状态、Scene/Binding、Business AI Task、业务溯源与发布门禁。框架管理 Session/Workspace/Step/Attempt/Checkpoint/底层组件与事件时优先引用其记录；产物复用文件存储；Dataset/Eval 复用已有实现。不得双写同一事实而无一致性策略。正式定义及必要历史可导出/迁移。

Runtime Provider 是主要隔离边界；Model、Sandbox、Evaluation、Telemetry 按实际需要设置薄接口；External 只预留自然扩展点。业务代码不引入框架专有对象。新任务可切换；旧任务固定 Provider/版本，不能将不同框架 Checkpoint 无条件互换。实时安全策略可禁止旧发布继续执行。避免万能 DSL、任意插件热加载、插件市场及不必要的抽象。

### 10.3 统一 V1 范围（替代所有早期阶段 P0）

| 范围 | 决策 |
|---|---|
| 六类资产统一元数据、版本、依赖与治理 | P0；Knowledge 仅基本定义与引用，完整 RAG 按需复用 |
| Capability 输入输出契约、发布快照 | P0 |
| 模型配置、内部 MCP、HTTP、原生 Tool、凭据与执行配置 | P0 |
| 受控脚本沙箱 | P0 |
| AI Builder 自然语言实际创建/修改/复用/调试/准备发布 | P0，后端接口 |
| Direct LLM、Single Agent、Skill、Tool、基础 Workflow | P0 |
| Run、异步/同步等待/流式、超时、取消、必要安全恢复、权限及风险控制 | P0 |
| 业务 Scene、绑定、上下文、工具、产出应用及溯源 | P0 |
| 基础规则评测、版本回归、发布门禁、观测、审计及自动化测试 | P0 |
| 完整知识检索、高级多 Agent、复杂 Workflow、自动优化、分布式调度、复杂事件自动化 | P1 按需增强 |
| AI Studio/业务前端、实际第三方 AI 接入、Marketplace | 暂缓 |

### 10.4 最终三闭环

A：自然语言 → AI Builder 实际创建/复用资产 → 调试 → 授权发布。

B：真实业务请求 → Scene/Binding → Runtime → 结构化候选结果 → 业务校验及应用 → 溯源。

C：API 测试任务 → Agent/Workflow → Tool/沙箱 → 真实执行 → 测试结果及证据。

真实业务模块缺失时仅可验证契约，不能宣称业务闭环通过。Provider 替换需要真实替代实现证明调用边界，而不是只用 Mock。验收安全、版本、权限、可靠性、业务回归及最少代码。

---

## 11. Phase 10 — 技术选型与开源项目复用（已确认优先 PoC 方向）

Agno + AgentOS + OpenSandbox 作为优先 PoC，不是无条件最终选型。Agno 的 Agent/Workflow/Skills/Tools/Models/MCP/Session/Components/Registry/Streaming/任务/评测/Trace 是优先验证的复用面，功能可用性取决于实际锁定版本。VERIX 不依赖上游私有对象，不修改上游源码，不把文档宣传视作实测结论。OpenSandbox 需验证部署和实际隔离；原生模型适配优先，不默认部署 LiteLLM；原生评测观测优先，不默认部署 Langfuse/Phoenix。替代候选为 Mastra（TS，检查企业组件许可）和 LangChain/LangGraph/Deep Agents（Python，可能需要更多治理代码），其他候选按实际技术栈调查。详细决策、官方参考及风险见 `01_TECHNICAL_SELECTION.md`。

Batch 01 先完成仓库审查、选定版本及许可证/依赖审查、真实运行和安全验证、可替换性实验，产出 ADR 与差距清单；技术门禁通过后方可建议正式采用。未确认技术栈、真实集成成本和实际依赖前，不锁定目录、数据库迁移或服务拓扑。

---

## 12. Phase 11 — 实施路线与交付（已确认五批次修订）

用户最终确认五批次、逐批验收的协作方式，覆盖早期一次性 Master Task 及八工程阶段方案；不按十一设计阶段分别下发，也不一次性让 Codex 完成全部 V1。

| Batch | 范围 | 交付目标 |
|---|---|---|
| 01 技术验证与架构落地 | 仓库审查、最小 PoC、选型 ADR、部署/复用/风险及成本 | 真实验证底座；只做隔离 PoC，不实施生产功能 |
| 02 核心基础能力 | 资产、资源、发布、统一执行、权限、沙箱、必要可靠性 | API 创建、发布、实际执行 |
| 03 AI Builder | 对话构建、资产复用、草稿、调试及发布准备 | AI 创建 AI 闭环 |
| 04 业务集成 | Scene、Binding、上下文、业务工具与输出 | 真实业务产出和执行闭环 |
| 05 质量、安全及最终交付 | 评测、观测、完整回归、精简审查、验收证据 | V1 最终验收与交付 |

安全、权限、可靠性、测试及最少代码贯穿所有批次。每批次只下发一份任务；内部子任务自主推进，普通问题自行解决；完成报告后由用户审查批准下一批次。当前仅授权准备和执行 Batch 01 的隔离 PoC（实际执行由 Codex 在用户环境内进行），不自动开始 Batch 02。不提前生成后续批次详细指令。

最终交付需记录实际项目和版本、复用能力、新增代码及依赖/部署/迁移、测试命令和 PASS/FAIL/BLOCKED/NOT RUN、真实证据、安全/许可证、限制及 Git 状态。未经授权不 commit/push/merge/部署。详细全局规则见 `02_IMPLEMENTATION_RULES.md`，当前任务见 `03_BATCH_01_POC.md`。

## 13. 决策状态与限制

| 设计阶段 | 状态 |
|---|---|
| 01–06 | 已确认；前端部分延后，早期 P0 被 Phase 09 收敛范围覆盖 |
| 07 | 长期方向保留，当前实施暂缓，仅保留扩展边界 |
| 08–09 | 已确认；原生评测观测及轻量实现优先 |
| 10 | 已确认优先 PoC 技术组合，正式采用待验证 |
| 11 | 已确认五批次实施路线，只下发 Batch 01 |

本文件基于历史 Phase 01–06 Markdown 与后续对话整理，非逐字实录。本次未读取 VERIX 实际仓库、未安装依赖、未执行 PoC、未验证许可证或安全配置。历史示例与模拟指标不是实测数据。实际后端语言、权限、数据库、任务队列、业务 API、模型凭据及沙箱环境均需 Batch 01 核实。没有任何实施批次已被验收。
