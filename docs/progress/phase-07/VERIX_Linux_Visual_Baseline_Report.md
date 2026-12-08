# VERIX Linux 视觉基线报告

日期：2026-12-08
范围：Playwright 视觉回归、Linux 基线、CI 平台路径、字体/语言/时区/视口/动效/测试数据。
状态：**BLOCKED**（未生成 Linux 基线，不伪造）。

## 1. 结论

- macOS 43 张基线仍有效，当前视觉回归 43 通过。
- **Linux 基线未生成**；`apps/frontend/e2e/visual-baselines/linux/` 不存在。
- CI 使用 `ubuntu-24.04` + `.nvmrc` Node 26.13.1 + pnpm 11.1.3；本地可用的 Linux 开发容器是 **Debian 13 arm64**，与 CI 的 **Ubuntu 24.04 x86_64** 不一致，不能把其截图当作 CI 基线。
- 已尝试真实 Linux 浏览器环境，但未获得可执行浏览器：
  - `docker run --rm --platform linux/amd64 mcr.microsoft.com/playwright:v1.64.0-noble node -v` 长时间无镜像产出，已停止。
  - 在 `verix-dev-frontend-1`（Debian 13 arm64）执行 `pnpm exec playwright install chromium`，缓存仅有 `.links`，无浏览器 payload，已停止。
- 未复制 macOS 图片，未放宽阈值，未自动接受差异。

## 2. 现有配置

| 项 | 实际值 | 证据 |
|---|---|---|
| Playwright | 1.64.0 | `apps/frontend/package.json`、`playwright --version` |
| 视觉项目 | Chromium，1440×900，深色 | `apps/frontend/playwright.config.ts` |
| 快照路径 | `e2e/visual-baselines/{platform}/{arg}{ext}` | 同上 |
| 现有基线 | 43 张，全部 `darwin/` | 目录扫描 |
| 更新策略 | `updateSnapshots: 'none'` | 同上 |
| 停用动画 | `animations: 'disabled'` | 同上 |
| 减少动效 | `reducedMotion: 'reduce'` | 同上 |
| 隐藏光标 | `caret: 'hide'` | 同上 |
| 像素差异阈值 | `maxDiffPixelRatio: 0.002` | 同上（未修改） |
| 视图/主题 | 1440×900、dark | 同上 |
| locale / timezone | **未显式设置** | `use` 配置无 `locale`/`timezoneId` |
| deviceScaleFactor | 未显式设置（默认 1） | 同上 |
| 字体 | CSS 系统字体栈（Inter/SF Pro/PingFang/Noto/YaHei 等），未打包字体 | `tokens.css`、`index.html` |
| CI | Ubuntu 24.04 x86_64，Node `.nvmrc`，Playwright install `--with-deps` | `.github/workflows/quality.yml` |

## 3. 当前 macOS 基线证据

- 运行命令：`VERIX_E2E_URL=http://127.0.0.1:8080 pnpm exec playwright test --project=visual`
- 结果：**43 passed**（2026-12-08，当前工作树）。
- 基线目录：`apps/frontend/e2e/visual-baselines/darwin/`。
- 工作树状态：42 张已修改、1 张未修改（均为本次已验收 UI 的结果）；未提交。

## 4. 非确定性审计

| 风险 | 现状 | 结论 |
|---|---|---|
| 动画 | `animations: disabled` + `reducedMotion: reduce` | 已控制 |
| 光标 | `caret: hide` | 已控制 |
| 视口 | 1440×900 固定 | 已控制 |
| DPR | 默认 1（未显式） | 建议显式固定 |
| 语言 | 未显式 `locale`；`html lang=zh-CN` | 建议固定 `zh-CN` |
| 时区 | 未显式 `timezoneId`；使用系统时区 | 建议固定 `Asia/Shanghai` |
| 日期/随机 | 视觉 fixture 使用静态日期；real specs 用 `Date.now()` 但被跳过 | 页面视觉可控；真实 E2E 不应进视觉 |
| 字体 | 系统字体栈，Linux 可能回退 | **高风险差异源** |
| 加载态 | 视觉 page 等待网络/字体后截图；无统一 `document.fonts.ready` 断言 | 建议增加 |
| 服务/数据 | 视觉测试使用 route mock；非真实环境 | 可控但非真实数据 |

## 5. CI 平台路径风险

`playwright.config.ts`：

```ts
snapshotPathTemplate: '{testDir}/visual-baselines/{platform}/{arg}{ext}'
```

CI 在 Linux 运行时 `platform=linux`，当前只有 `darwin/`。因此：

- 不能在 Ubuntu CI 上匹配现有基线；
- 直接把 darwin 图复制为 linux 是禁止的，也会掩盖字体/渲染差异；
- 在 `linux/` 生成并审查前，CI 视觉门禁应视为 **BLOCKED**，不能宣称 43 通过等于 Linux 通过。

## 6. 复现与解除阻塞的步骤

需在**真实 Ubuntu 24.04 x86_64 + Node 26.13.1 + pnpm 11.1.3**的 CI 等效环境执行：

```sh
cd apps/frontend
pnpm install --frozen-lockfile
pnpm exec playwright install --with-deps chromium
pnpm exec playwright test --project=visual
```

要求：

1. 使用 Playwright 1.64.0；浏览器版本由锁定的 Playwright 安装。
2. 建议固定 `locale: 'zh-CN'`、`timezoneId: 'Asia/Shanghai'`、`deviceScaleFactor: 1`；字体依赖需在 CI 安装并由团队确认（如 Noto CJK/Liberation），不得只靠宿主字体。
3. 逐张审查 `linux/` 差异，记录字体/抗锯齿/布局差异；不得调大 `maxDiffPixelRatio` 掩盖。
4. Linux 基线审查通过后，重新运行视觉并证明匹配；再更新 CI 为必需检查。
5. macOS 基线保留，不互相替换。

本次无法执行上述步骤，故不生成任何 Linux PNG。

## 7. 证据与限制

- 当前 macOS 视觉：43 passed（真实本机）。
- Linux 尝试：Docker 镜像拉取/浏览器下载未完成；无 `ms-playwright/chromium-*` 或 `visual-baselines/linux`。
- 未运行 Ubuntu CI；未验证 Linux 字体/DPR/时区。
- 本报告不声称 Linux 视觉通过；Task B 解除前，Phase 07.6 视觉门禁仍为 BLOCKED。
