# VERIX 视觉例外登记（Phase 07.4）

日期：2026-12-08
原则：语义 Token 优先；以下为页面级排版/遮罩/品牌快照等已审查例外，不为了“零硬编码”制造无意义 Token。

## 1. 非 Token 字号（34 处）

| 文件 | 行 | 声明 | 例外理由 |
|---|---:|---|---|
| `layouts/auth-layout/auth-layout.module.css` | 51 | `font-size: clamp(30px, 3.1vw, 44px);` | 品牌响应式字号，随视口变化 |
| `layouts/auth-layout/auth-layout.module.css` | 159 | `font-size: 24px;` | 页面级响应式/品牌展示字号 |
| `modules/home/home-page.module.css` | 33 | `font-size: 35px;` | 页面级响应式/品牌展示字号 |
| `modules/home/home-page.module.css` | 248 | `font-size: 40px;` | 页面级响应式/品牌展示字号 |
| `modules/home/home-page.module.css` | 997 | `font-size: 29px;` | 页面级响应式/品牌展示字号 |
| `modules/home/home-page.module.css` | 1013 | `font-size: 40px;` | 页面级响应式/品牌展示字号 |
| `modules/home/home-page.module.css` | 1036 | `font-size: 40px;` | 页面级响应式/品牌展示字号 |
| `modules/access/access-inspector.module.css` | 15 | `font-size: 22px;` | 页面级响应式/品牌展示字号 |
| `modules/access/access-inspector.module.css` | 45 | `font-size: 19px;` | 页面级响应式/品牌展示字号 |
| `modules/access/access-inspector.module.css` | 296 | `font-size: 21px;` | 页面级响应式/品牌展示字号 |
| `modules/access/access-workspace.module.css` | 12 | `font-size: 32px;` | 页面级响应式/品牌展示字号 |
| `modules/access/access-workspace.module.css` | 309 | `font-size: 27px;` | 页面级响应式/品牌展示字号 |
| `modules/platform/platform-settings.module.css` | 11 | `font-size: 30px;` | 页面级响应式/品牌展示字号 |
| `modules/platform/platform-settings.module.css` | 765 | `font-size: 28px;` | 页面级响应式/品牌展示字号 |
| `modules/platform/platform-settings.module.css` | 879 | `font-size: 24px;` | 页面级响应式/品牌展示字号 |
| `modules/platform/platform-settings.module.css` | 969 | `font-size: 23px;` | 页面级响应式/品牌展示字号 |
| `modules/platform/platform-settings.module.css` | 1065 | `font-size: 25px;` | 页面级响应式/品牌展示字号 |
| `modules/platform/platform-settings.module.css` | 1091 | `font-size: 15px;` | 页面级响应式/品牌展示字号 |
| `modules/platform/platform-settings.module.css` | 1110 | `font-size: 15px;` | 页面级响应式/品牌展示字号 |
| `modules/account/account-settings-page.module.css` | 11 | `font-size: 30px;` | 页面级响应式/品牌展示字号 |
| `modules/account/account-settings-page.module.css` | 126 | `font-size: 19px;` | 页面级响应式/品牌展示字号 |
| `modules/account/account-settings-page.module.css` | 307 | `font-size: 15px;` | 页面级响应式/品牌展示字号 |
| `modules/account/account-settings-page.module.css` | 573 | `font-size: 15px;` | 页面级响应式/品牌展示字号 |
| `modules/account/account-settings-page.module.css` | 578 | `font-size: 25px;` | 页面级响应式/品牌展示字号 |
| `modules/account/account-settings-page.module.css` | 768 | `font-size: 28px;` | 页面级响应式/品牌展示字号 |
| `modules/account/account-settings-page.module.css` | 773 | `font-size: 23px;` | 页面级响应式/品牌展示字号 |
| `pages/login-page/orbit-visual.module.css` | 165 | `font-size: 9px;` | 页面级响应式/品牌展示字号 |
| `pages/login-page/orbit-visual.module.css` | 174 | `font-size: 9px;` | 页面级响应式/品牌展示字号 |
| `pages/login-page/login-page.module.css` | 40 | `font-size: 21px;` | 页面级响应式/品牌展示字号 |
| `pages/login-page/login-page.module.css` | 277 | `font-size: 9px;` | 页面级响应式/品牌展示字号 |
| `pages/login-page/login-page.module.css` | 362 | `font-size: 35px;` | 页面级响应式/品牌展示字号 |
| `pages/login-page/login-page.module.css` | 577 | `font-size: 9px;` | 页面级响应式/品牌展示字号 |
| `pages/login-page/login-page.module.css` | 646 | `font-size: 30px;` | 页面级响应式/品牌展示字号 |
| `pages/login-page/login-page.module.css` | 664 | `font-size: 30px;` | 页面级响应式/品牌展示字号 |

## 2. 直接颜色（3 处）

| 文件 | 行 | 声明 | 例外理由 |
|---|---:|---|---|
| `modules/home/home-page.module.css` | 164 | `mask-image: linear-gradient(90deg, transparent, rgb(0 0 0));` | 遮罩/透明通道，非主题语义色；主题预览已 Token 化 |
| `pages/login-page/login-page.module.css` | 155 | `rgb(0 0 0) 32%,` | 遮罩/透明通道，非主题语义色；主题预览已 Token 化 |
| `pages/login-page/login-page.module.css` | 156 | `rgb(0 0 0) 75%,` | 遮罩/透明通道，非主题语义色；主题预览已 Token 化 |

## 3. 结论

- 主题语义色、主题预览、Chart、控件、状态色均已 Token 化或集中到 tokens.css。
- 剩余字号是页面级 display/响应式排版，不能安全合并为单一全局字号；保留为白名单。
- 剩余 3 处 `rgb(0 0 0)` 是渐变遮罩，不属于颜色主题；保留为 mask 例外。
- 重复组件（健康环、指标卡、详情容器）见资产清单，安排 07.4 后续抽取，不在本批强行合并。
