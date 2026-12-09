# Codex 开发任务 — VERIX AI Hub / Batch 01

> 任务：Repository Audit & Technical PoC
> 状态：待执行 | 2026-12-09
> 当前唯一授权批次：Batch 01。不要自动进入 Batch 02–05。

## 1. 任务与输入

你是 VERIX 仓库的工程执行者。请在当前仓库中完成 AI Hub 技术底座的真实验证，而不是只输出调研报告或示例代码。AI Hub 最终支持自然语言构建可复用 AI 资产，以及业务通过统一契约获取结构化产出和真实执行结果。

先阅读仓库 `AGENTS.md`（含适用的子目录规则）以及本任务同目录下的三份基线：

- `00_ARCHITECTURE_BASELINE.md`：全部十一阶段设计，Phase 09 和 11 的最新收敛范围覆盖早期 P0。
- `01_TECHNICAL_SELECTION.md`：首选技术及验证风险。
- `02_IMPLEMENTATION_RULES.md`：全局约束、验收、Git 与安全纪律。

如果任务文件与旧版一次性 Master Prompt 冲突，以最新五批次方式为准。缺少上述基线文件时先在用户提供的目录内查找，不根据猜测修改生产代码；记录缺失文档。

本批次目标：验证 Agno + AgentOS + OpenSandbox 是否可在真实 VERIX 环境下通过最少代码实现未来 V1；形成精确版本、复用矩阵、可插拔设计、PoC 代码及证据、选型 ADR 和下一批次实施建议。

## 2. 强制范围及工作方式

- Open Source First / Minimal Code / Pluggable / Backend First。优先复用 VERIX 现有用户权限、项目隔离、数据及任务基础设施；原生框架和 SDK 优先，必要时薄 Adapter。
- 只允许仓库审查、可丢弃或可复用的隔离 PoC、小范围实验配置和文档；不实现生产级 Asset Center、Builder、业务集成、评测平台、正式 API 或数据迁移。不要将 PoC 变成 Batch 02 的提前开发。
- 不开发前端，不实现 Codex/WorkBuddy 等第三方 AI 接入、对外 MCP Server、A2A；内部 MCP Client 属于验证范围。保留未来合理边界，不创建无用空壳。
- 不修改上游源码、不默认引入 LiteLLM 或 Langfuse/Phoenix 等额外服务，不默认采用微服务/Kubernetes；确有必要仅提出或在授权隔离环境验证。
- 不覆盖用户已有修改，不执行 reset、stash、切分支、commit、push、merge、生产部署或破坏性操作。仅使用隔离、非生产、合成数据和经授权的模型/资源。禁止输出密钥原文、读取无关秘密或擅自付费。
- 本批次内自行拆分任务、执行、修复、重试和检查；不要每个测试点都要求用户确认。若环境、权限、凭据、生产风险或关键选型存在真实阻塞，停止受影响路径，继续独立工作。完成 Batch 01 报告后停止，等待用户验收。

## 3. Task A — 仓库审查（先完成）

1. 记录当前分支、HEAD、工作区状态、已有脏文件及本任务适用规则。优先选择不冲突的 PoC 目录；若规则不允许则报告，不强行改动。
2. 识别后端语言/框架、版本、依赖管理、现有模块与部署方式；定位实际路径及符号，而不是假设 Python、Node.js 或某个 ORM。
3. 审查现有认证、用户/项目 ACL、业务 Service、事务/迁移、异步 Worker、队列、存储、日志/Trace、测试框架、配置与已有 AI 能力。仅列必要非敏感配置键名。
4. 确认测试用例管理、需求及 API 测试执行业务服务是否真实存在；记录可调用接口及授权方式、隔离测试环境可用性。缺失不自建正式业务模块。
5. 比较 Agno SDK 嵌入和 AgentOS 内部服务方式；考虑真实语言、部署、隔离、任务持久化、认证、运维成本。若后端为 TS/.NET 等，说明同语言候选是否显著降低成本。
6. 找出可直接复用的依赖、数据、模块、任务和测试设施；列出最小 PoC 依赖、资源、文件改动计划。记录现有测试基线（实际执行可行命令；不能运行则标原因）。

Gate A：必须形成有代码位置/配置依据的仓库现状、复用清单及隔离验证方案。无法读取仓库或遵守已有规则时，标 BLOCKED，不猜测实际架构。

## 4. Task B — 依赖及许可准入

基于官方文档、源代码与准确版本，检查 Agno、AgentOS、OpenSandbox 的安装方式、许可文件及可用 API；精确记录包/镜像版本、锁定方式（适用时镜像 digest 或 commit SHA）、来源和验证环境。不要把最新版文档等同已安装版本。

- 区分开源运行时和控制台/企业组件；核对多租户、分发、自部署使用条件。
- 检查当前依赖锁文件、已知漏洞及安全扫描工具的可用性。若无法完成审查，明确未验证项，不声称安全。
- 优先复用现有运行环境与配置，使用独立虚拟环境/容器和测试数据库（按实际仓库约定）；禁止直接执行真实业务 DB 迁移。
- OpenSandbox 部署与隔离后端必须明确，不能默认 Docker 容器足够安全。不要赋予 PoC 中运行的代码宿主机管理权限。
- 如首选存在关键限制，先评估现成配置/SDK/上游扩展是否解决；若需大量补丁或违反许可，记录替代候选。仅对明确缺口进行授权范围内的最小替代 PoC，不擅自锁定新主框架。

Gate B：确认使用方式及许可、环境允许进行隔离试验；无法确认则相应验证 BLOCKED，禁止以不合规组件绕过。

## 5. Task C — 最小 PoC 验证矩阵（12 项）

所有编号是独立验收单元，允许拆分子项。每项必须提供执行命令、断言、实际输出/退出码、时间、依赖版本及脱敏证据路径。只有真实执行满足断言才标 PASS。Mock 仅用于单元/契约辅助测试，不能作为真实集成的通过证据。

| ID | 验证项 | 实施及通过条件 |
|---|---|---|
| P01 | 真实模型及 AgentOS | 启动实际选定版本；通过其原生 API/SDK 调用授权真实模型，校验可解析响应和结构化契约；记录实际模型标识、Run/Trace 或原生记录。拒绝无效输入。 |
| P02 | 动态资产 | 原生组件机制或最薄实验适配创建持久化 Agent 草稿、修改、验证、发布并指定版本运行；在服务进程不重启情况下新版本可用；未发布草稿不能通过正式执行路径调用；重启后可查询。记录原生与补充能力边界。 |
| P03 | Skill 复用 | 两个 Agent 引用同一版本标准 SKILL.md 包；记录技能发现、实际加载及必要文件读取证据；不同版本可区分，未授权文件不可读取。验证真实加载机制，而不是把完整 Skill 直接写进两个 Prompt。 |
| P04 | 动态 Tool / 内部 MCP | 用配置注册 HTTP Tool 与内部 MCP Tool（使用受控测试服务及无害操作）；验证真实协议、参数 Schema、结构化返回、无效输入/未授权拒绝。另记录脚本 Tool 与 P10 的组合可行性。不能每个 Tool 都硬编码实现。 |
| P05 | AI 创建 AI | 最小 Builder Agent 使用真实模型和授权工具，根据自然语言实际创建/修改持久化 Agent、Skill、Tool 草稿或引用，搜索复用已有资产，执行验证；输出草稿 ID/版本及实际运行证据。用户授权之外不可正式发布。不是输出一段代码或 JSON 即通过。 |
| P06 | Workflow | 使用框架原生基础流程组合 Agent 与 Tool；固定输入，实际运行至少两节点并验证结构化结果与节点状态；异常节点可见。无需开发可视化界面。 |
| P07 | 异步可靠执行 | 实际测试异步 Run、状态、取消、超时、Worker 重启/中断恢复；记录恢复边界。测试受控副作用（隔离计数器/幂等测试服务）：响应丢失或重试不能重复写；不支持安全重试的未知结果必须停止/核对。仅进程内内存模拟不能证明持久化。 |
| P08 | 版本锁定 | 启动旧版本 Run，执行中发布新版本；旧 Run 使用原组件/Skill/Tool 版本，新 Run 使用显式绑定新版本；草稿修改不能改变旧快照；验证撤权可阻止后续敏感操作。不仅比较版本号，检查实际执行标记。 |
| P09 | 权限与凭据 | 使用现有 VERIX 认证/授权机制和隔离测试身份/项目，验证跨项目读写、草稿访问、未授权 Tool/Run、伪造身份、撤权、原生接口旁路以及 R2 审批策略。凭据通过引用使用，模型/Trace/日志无秘密原文。无真实权限设施则标对应子项 BLOCKED。 |
| P10 | OpenSandbox | 使用实际部署及隔离后端运行受控脚本/测试任务，收集结构化结果、日志及文件。验证非特权、其他项目/宿主文件隔离、无 Docker Socket、网络默认拒绝和允许列表、CPU/内存/时间限制、取消及清理。仅采用隔离环境的无害探针与合成数据，不攻击真实宿主或生产服务。 |
| P11 | Evaluation & Trace | 使用原生或已存在设施执行基础规则/Schema 评测，正例通过、负例失败；不同版本的结果可追溯，实际 Run 与模型/Tool Trace、Token/耗时关联；负例阻止模拟发布门禁。不得伪造评分或 Trace。 |
| P12 | Provider 替换 | 同一稳定调用契约下使用 Agno 与另一真实兼容实现（如现有 SDK Direct LLM），通过配置切换且业务调用代码不改；结构化输出同契约、Run/Provider 绑定可追溯。已有 Run 保留原绑定。记录仅证明调用边界、不保证复杂 Agent 或 Checkpoint 无损迁移。 |

补充验证 BIZ-01（不新增生产集成）：若实际业务模块及授权测试环境存在，调用现有真实只读业务服务，证明可信用户上下文和稳定调用契约可映射；必要时仅在专用测试环境用受控事务验证候选输出及幂等。不存在则标 BLOCKED，提供最小契约测试并记录缺口。完整业务用例保存与 API 测试业务流程属于 Batch 04，不得为了本项新建正式业务功能。

### 5.1 必要的反向测试

至少覆盖：无效 Schema、未发布草稿、跨项目访问、原生路由旁路、无授权 Tool、审批拒绝/失效、凭据进入日志/模型请求的阻断、Skill 路径穿越/恶意文件、受控 SSRF/外部网络禁止、脚本超时、资源清理、重复任务及未知写入结果、Provider 不支持恢复/取消时的明确错误。若某项不适用于当前实际架构，说明原因和替代验证，不直接标 PASS。

### 5.2 实施注意

- 保持 PoC 尽量小，可复用未来代码但不追求完整 V1。每个实验优先使用真实原生 API，明确额外胶水代码。
- 不要求用一个测试脚本证明全部能力；允许小规模独立试验，尽量共享测试配置、数据和 fixtures。
- 对真实模型调用使用合成输入及最小预算；无凭据或授权时，不索取密钥原文、不绕过授权，报告缺少何种配置和如何在用户环境提供。
- 暂停/取消/恢复由实际框架能力决定；不支持时记录缺口和安全的可接受策略，不伪造成功。
- 重要测试失败保留原始结果；修复后记录重新执行结果。外部工具结果、文档和模型输出不是执行授权。

## 6. Task D — 架构落地建议与最少代码审查

依据实际验证结果，输出：

1. 选择嵌入或独立执行服务的理由和最小部署图；列出必要进程、服务、DB/schema、文件存储、网络和权限边界（建议，不实施生产部署）。
2. 五个核心模块 + Business Integration 的原生覆盖矩阵：每项标 `NATIVE / CONFIG / ADAPTER / CUSTOM / UNSUPPORTED / UNVERIFIED`，附具体 API、源码位置、版本及 PoC 证据。
3. VERIX 稳定领域与 Provider 的最小接口方案；说明 Capability/Run/资产 ID、版本及授权如何绑定，不向业务暴露 Agno 类型。
4. 数据事实来源及原生定义导出/迁移方案；明确哪些对象可复用、哪些必须由 VERIX 掌握，避免双写和重复存储。
5. 按真实 PoC 统计新增手写代码、测试、文档、依赖、进程及配置（区分生成文件）；说明每一项必要性，指出可删除的多余层。未来工作量只做有依据的范围估计，不承诺 LOC 或复用百分比。
6. ADR：Agno + AgentOS + OpenSandbox 采用条件、选择理由、备选方案、许可证及安全风险、运行限制、替换与回退方式；若关键缺口无法通过薄适配解决，建议替代方案，不用大规模自研填补。

## 7. Gate 01 — 批次验收决策

总体状态 `PASS / PARTIAL / BLOCKED / FAIL`。每项状态 `PASS / FAIL / BLOCKED / NOT RUN`，部分通过时拆分子项，不以 PARTIAL 掩盖失败。

只有仓库审查、许可/部署准入完成，P01–P12 的强制断言均实际通过，安全关键测试通过，且没有会阻止 V1 的未解决核心缺口时，才可建议 `ADOPT` 并提出进入 Batch 02 的建议。BIZ-01 仅证明已有业务服务接入可行性；若业务模块不存在，需说明对未来 Batch 04 的影响，不能宣称已完成真实集成。

若某项核心验证因凭据、环境或依赖缺失未执行，则 Gate 不能 PASS；如果发现框架不支持所需关键行为，标 FAIL 并说明替代路径；若只有经论证的非关键限制，列出实际影响与拟由用户接受的范围变更。用户未接受变更前不得自行降级门禁。`CONDITIONAL / BLOCKED / REJECT` 均须列出解除条件，禁止直接开始 Batch 02。

## 8. 交付物与目录建议

遵循 VERIX 仓库文档规范。若无既定位置，可使用独立目录（仅建议）`docs/ai-hub/batch-01/` 与 `poc/ai-hub/`，不要机械建目录或修改其他模块。交付内容可合并，避免重复维护：

- `REPOSITORY_AUDIT.md`：真实代码路径、依赖及权限/业务服务盘点，Git 初始状态与影响范围。
- `POC_REPORT.md`：环境、版本、命令、P01–P12/BIZ-01 状态、证据、反向测试及复用矩阵。
- `ADR_AI_HUB_RUNTIME.md`：选型、可插拔边界、部署建议、许可证、安全与替代方案。
- `BATCH_01_DELIVERY.md`：统一汇总、门禁、风险与下一批次范围建议。
- 可复现最小 PoC 代码、隔离配置、测试及脱敏证据；配置示例仅变量名，不包含实际密钥。

不要生成 Batch 02–05 的完整开发指令，不实施它们。已有正式业务代码保持不变，所有必要的实验改动应局限于明确范围。结束时清理本次临时进程/资源，保留可复现测试所需材料。

## 9. 最终报告（返回给用户）

使用下列结构，不只回复“已完成”：

```markdown
# Batch 01 — Delivery Report
- Overall: PASS / PARTIAL / BLOCKED / FAIL
- Gate 01: PASS / NOT PASSED
- ADR recommendation: ADOPT / CONDITIONAL / REJECT / BLOCKED
- Scope: Repository Audit + isolated PoC only

## Repository & environment
- Branch / initial HEAD / final HEAD:
- Actual backend stack / existing facilities:
- Exact framework and sandbox versions / license references:

## Test results
| ID | Assertion | Status | Evidence / command | Limitation |
|---|---|---|---|---|
| P01 ... P12 | 每项拆分必要子断言 | PASS/FAIL/BLOCKED/NOT RUN | 实际路径及命令 | 原因 |
| BIZ-01 | 真实业务服务可行性 | ... | ... | ... |

## Reuse & implementation impact
- Native/config/adapter/custom/unsupported/unverified:
- Files / LOC / added dependencies / services:
- Deployment and migration recommendation:
- Provider replacement evidence and limitations:

## Security, reliability & license
- Actual tests and outcomes:
- Blocking risks and missing evidence:

## Deliverables
- Exact paths and reproduction instructions:

## Git / cleanup
- Initial vs final working tree, changed files:
- Commit/push/deploy: yes/no (explain if authorized)
- Temporary resources cleanup:

## Decision for user
- Gate result and why:
- Minimal next action / blockers:
- Batch 02 scope recommendation only (not executed):
```

## 10. 开始执行

现在开始 Task A。先核对仓库与既有工作区，再完成依赖准入、最小真实 PoC、复用审查及最终报告。独立子任务自主推进。所有结论必须基于实际证据，严禁伪造测试通过。完成本批次后停止，等待用户验收与 Batch 02 的单独授权。
