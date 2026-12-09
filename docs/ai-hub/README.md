# VERIX AI Hub Development Pack

版本：V1.0（2026-12-09） | 当前状态：设计基线已整理，Batch 01 待执行。

## 文件说明

| 文件 | 用途 |
|---|---|
| `00_ARCHITECTURE_BASELINE.md` | 全部十一阶段设计；保留前六阶段详细内容，补齐后续阶段及最终范围 |
| `01_TECHNICAL_SELECTION.md` | Agno + AgentOS + OpenSandbox 优先 PoC；复用矩阵、候选、风险与 ADR 门禁 |
| `02_IMPLEMENTATION_RULES.md` | 四项强制约束、五批次路线、安全/Git/证据规则 |
| `03_BATCH_01_POC.md` | 本次唯一 Codex 开发指令：真实仓库审查、隔离 PoC、选型报告及 Gate 01 |

## 如何交给 Codex

1. 解压本包，将四份 Markdown 放在 VERIX 仓库内符合其文档规范的同一目录（如 `docs/ai-hub/`；若仓库另有规范则遵循现有规范）。不要覆盖已有文档或未提交修改。
2. 在 Codex 打开实际 VERIX 仓库及工作分支。
3. 发送下列指令，路径按实际存放位置调整：

> 请先读取 `docs/ai-hub/00_ARCHITECTURE_BASELINE.md`、`01_TECHNICAL_SELECTION.md`、`02_IMPLEMENTATION_RULES.md`，严格执行同目录 `03_BATCH_01_POC.md` 的全部要求。本次仅允许 Batch 01 的仓库审查和隔离 PoC。完成真实验证、ADR、Gate 01 及交付报告后停止；不要进入 Batch 02，不提交、不推送、不部署，不覆盖现有修改。

4. Codex 返回完整交付报告后，先审查证据和 Gate 01 再决定是否启动 Batch 02。不要只依据总体 PASS 字样验收。

## 五批次（后续仅列路线）

01 技术验证与架构落地 → 02 核心基础能力 → 03 AI Builder → 04 业务集成 → 05 质量、安全及最终交付。

不下发 Batch 02–05 指令；根据前批真实结果再制定。前端及实际第三方 AI 接入暂缓。内部 MCP Client 保留在 V1。

## 重要说明

本包是已确认讨论决策的归纳整理，并非已完成工程实现或实测报告。原 Phase 01–06 文件保留为历史记录，本包采用最新决策覆盖早期优先级。尚未读取实际仓库、运行 PoC 或核查选定版本许可证。框架最终采用、目录、物理部署、依赖和实际代码量待 Batch 01 验证。此包没有修改 VERIX 仓库，也没有启动 Codex。
