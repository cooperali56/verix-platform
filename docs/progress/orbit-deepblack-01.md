# ORBIT-DEEPBLACK-01 · Deep Black 全局深色主题验收

日期：2026-12-08
范围：VERIX Frontend 2.0 全部深色页面、公共组件、全局壳、交互态；不重新设计页面，不修改浅色主题、布局、排版、动效、认证、权限与业务逻辑。

## 1. 结论

深色主题已从偏灰的暖岩灰整体切换为 Deep Black Surface 体系，页面、工作区、卡片、表头、浮层和侧栏形成更清晰的明度层次。功能色（电光青柠、冰川蓝、薄荷绿、琥珀橙、智能紫、危险色）保持不变；浅色主题未改动。

- Token 对比度：112 组通过（含控件边界 3:1）。
- 视觉基线：43 张深浅基线全部通过；33 张深色页面前后截图平均亮度 **46.5 → 30.4**，深色像素占比提升至 **60.5%–93.3%**。
- 全量 Chromium：64 项通过，3 项真实账号跳过。
- 设置 E2E：Chromium 10、Firefox/WebKit 20 通过。
- 单元测试：97 项通过。
- 构建：JS 530.51 kB / gzip 159.62 kB，CSS 142.95 kB / gzip 21.79 kB。

## 2. Token 映射

| Token | 调整后 | 用途 |
|---|---|---|
| Surface 0 | `#10110F` | 应用外框/页面画布 |
| Surface 1 | `#151613` | 主工作区 |
| Surface 2 | `#1D1F1B` | 卡片、内容面板 |
| Surface 3 | `#262823` | 表头、控件、工具栏、悬停 |
| Surface 4 | `#30332C` | 菜单、抽屉、弹窗 |
| Sidebar | `#35271F` | 全局侧栏/品牌面 |
| Border subtle | `#2B2E27` | 发丝分隔 |
| Border default | `#34382F` | 容器弱边界 |
| Border strong | `#454A3F` | 强边界 |
| Control border | `#6E7566` | 表单控件，满足 3:1 |
| Text primary | `#F0F1EB` | 主要文字 |
| Text secondary | `#B5BAAF` | 次要文字 |
| Text muted | `#92988C` | 辅助文字 |

- `surface-subtle` = `#21231E`，`surface-feature` = `#3A2A20`，保持 Surface 2–4 的层次。
- 认证叙事面、首页任务焦点区、侧栏继续使用深色品牌层，但基底同步加深；浅色主题中的这三个品牌面仍保持原有值。
- 功能色 Token 未改；语义 `surface/border/hover` 继续由功能色与 Surface 2 混合计算，不逐页硬编码。

## 3. 截图与对比

目录：`artifacts/orbit-deepblack/`

- `contact-sheet-before.png`：33 张深色页面前置基线。
- `contact-sheet-after.png`：33 张深色页面调整后截图。
- `before/`、`after/`：逐页 PNG（登录、首页、用户、角色、权限、个人设置、系统设置、审计、任务、调度、健康、会话、Playground、弹窗/抽屉/移动端）。
- `light/`：浅色主题抽查基线（10 张），用于确认浅色值未变。
- `comparison.json`：每页前后平均亮度与深色像素占比。

### 代表性前后亮度

| 页面 | 调整前平均亮度 | 调整后 | 深色像素占比（后） |
|---|---|---|---|
| 首页 1440 | 49.5 | 33.3 | 77% |
| 登录桌面 | 46.1 | 32.9 | 89% |
| 用户与权限 · 用户 | 48.5 | 31.7 | 80% |
| 用户与权限 · 角色 | 48.9 | 32.1 | 79% |
| 个人设置 | 46.8 | 30.8 | 80% |
| 系统设置 | 45.1 | 29.3 | 82% |
| 审计日志 | 46.4 | 29.9 | 82% |
| 设计 Playground | 47.4 | 29.1 | 84% |

调整后没有大面积纯黑；页面仍有 Surface 0→4 的明度差，控件边框、悬停、选中和浮层可见。

## 4. 检查证据

| 检查 | 命令 | 结果 |
|---|---|---|
| TypeScript / ESLint / Prettier | `tsc --noEmit`、`eslint .`、`prettier --check .` | 通过 |
| Token 对比度 | `python3 scripts/check-frontend-contrast.py` | 112 组通过 |
| 全量视觉 | `playwright test --project=visual` | 43 张通过（含 33 张深色） |
| 全量 Chromium | `playwright test --project=chromium` | 64 项通过，3 项真实账号跳过 |
| 设置三浏览器 | `settings.spec.ts` Chromium/Firefox/WebKit | 10 + 20 项通过 |
| 单元 | `vitest run` | 20 文件 / 97 项通过 |
| 构建 | `vite build` | 通过（单 chunk >500kB 既有警告） |

- 深色页面 1440/1920/移动/平板、弹窗、抽屉、空状态、确认框全部纳入前后截图。
- 浅色基线通过；Token 浅色块只增加 `border-default/strong` 与 `text-muted` 别名，既有颜色值未变。
- 表单控件边界 `#6E7566` 对画布/内容面的对比分别为 3.97:1 / 3.48:1；这是对“Border strong #454A3F”建议的可访问性补充，strong Token 本身仍为 `#454A3F`。

## 5. 文档同步

- [Color System V2.3 · Deep Black](../design/FRONTEND-V2-COLOR-SYSTEM.md)：Surface、边框、文字、功能色与验证口径。
- [Design System](../design/DESIGN_SYSTEM.md)：Surface 表与边框/文字表。
- [前端规范](../standards/04-FRONTEND-STANDARD.md)：全局深色 Token 与禁止逐页硬编码规则。
- [组件登记](../design/FRONTEND-V2-COMPONENTS.md)：组件只消费 Token，禁止旧灰色背景。
- [Frontend 2.0 执行包](../frontend-v2/README.md)：Deep Black 基线。
- [前端 AI 约束](../frontend-v2/AGENTS.frontend.md)：Deep Black + 侧栏 + 禁止硬编码。

## 6. 偏差与注意事项

1. **控件边框**：为达到 3:1，`border-control` 使用 `#6E7566`，比 `border-strong #454A3F` 更亮；不改变控件布局。
2. **主题预览缩略图**：个人设置的主题缩略图使用固定的小型预览色（不是页面主题），已同步为新的 `#10110F`/`#35271F`/青柠，以保证预览与真实主题一致。
3. **浅色主题**：仅新增语义别名，既有颜色值不变；浅色视觉基线通过。
4. **单 chunk 体积**：>500kB 警告为既有工程基线，本批未拆分，未改变依赖。
5. **未提交**：本批和此前登录/首页/用户与权限/个人设置改动均未提交、未推送、未部署。

## 7. 回滚

恢复 `apps/frontend/src/design-system/styles/tokens.css` 中 dark 块、认证/首页/侧栏 dark Token 及个人设置主题预览缩略图值；删除 `artifacts/orbit-deepblack/` 与本文档。浅色块新增别名可保留，不影响颜色。运行 `playwright test --project=visual` 恢复旧基线；重跑对比度与 axe。
