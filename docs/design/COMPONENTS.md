> **历史文档（Frontend 1.0）。** Frontend 2.0 Phase 00 已归档并删除旧 UI，本文仅作历史参考，不构成当前开发依据。当前规范见 [Frontend 2.0 执行包](../frontend-v2/README.md)。

# 公共组件目录与使用指南

先查表定位源码与参数。组件源码是类型和默认值的维护入口。示例中的 `t()` 由调用者从功能模块的中英文资源提供。

## 基础组件

| 源码 | 用途与参数 | 使用示例 |
|---|---|---|
| [button.tsx](../../apps/frontend/src/components/ui/button.tsx) | `Button` 支持原生按钮属性、`variant`、`size`、`asChild`。`buttonVariants` 提供同套外观 | `<Button type="submit">{t('save')}</Button>` |
| [dialog.tsx](../../apps/frontend/src/components/ui/dialog.tsx) | Radix Dialog 组合，根支持 `open`、`onOpenChange`，`DialogContent` 支持 `showCloseButton` 和 Radix 焦点回调 | `<Dialog open={open} onOpenChange={setOpen}>`，内容组合 `DialogTitle`、`DialogDescription` 和 `DialogFooter` |
| [dropdown-menu.tsx](../../apps/frontend/src/components/ui/dropdown-menu.tsx) | Radix 动作菜单，提供 Trigger、Content、Item、复选、单选及子菜单 | `<DropdownMenuItem onSelect={rename}>{t('rename')}</DropdownMenuItem>` |
| [command.tsx](../../apps/frontend/src/components/ui/command.tsx) | cmdk 包装，提供输入、空状态、分组和项目。CommandDialog 提供对话框组合 | `<CommandItem onSelect={openPage}>{t('overview')}</CommandItem>` |
| [toggle.tsx](../../apps/frontend/src/components/ui/toggle.tsx) | Radix 单个可按下切换，支持 `pressed`、`onPressedChange`、`variant`、`size` | `<Toggle aria-label={t('pin')} pressed={pinned} onPressedChange={setPinned} />` |
| [toggle-group.tsx](../../apps/frontend/src/components/ui/toggle-group.tsx) | Radix 切换组，支持单选和多选模式，子项用 `value` | `<ToggleGroup type="single" value={mode} onValueChange={setMode}>` |
| [tabs.tsx](../../apps/frontend/src/components/ui/tabs.tsx) | Radix 页内标签切换，支持受控 `value`、`onValueChange` 和手动激活。配合 TabsList、TabsTrigger、TabsContent 使用 | `<Tabs value={selected} onValueChange={select} activationMode="manual">` |
| [alert.tsx](../../apps/frontend/src/components/ui/alert.tsx) | 提示原语，提供 Alert、Title、Description 与 `variant` | `<Alert><AlertTitle>{t('notice')}</AlertTitle></Alert>` |
| [empty.tsx](../../apps/frontend/src/components/ui/empty.tsx) | 空白状态的布局原语，按需组合 Header、Media、Title、Description、Content | 页面通常用 `<EmptyState title={t('noResults')} />` |
| [skeleton.tsx](../../apps/frontend/src/components/ui/skeleton.tsx) | 骨架占位，接收原生 div 属性，通常用在 LoadingState 内 | `<Skeleton className="h-3 w-20" aria-hidden="true" />` |
| [verix-mark.tsx](../../apps/frontend/src/components/ui/verix-mark.tsx) | 品牌标志，支持 `className` | `<VerixMark className="verix-mark" />`，由调用处提供品牌语义 |

## 通用组合

| 源码 | 用途与参数 | 使用示例 |
|---|---|---|
| [feedback.tsx](../../apps/frontend/src/components/ui/feedback.tsx) | `LoadingState(label?)`、`EmptyState(title?, description?, children?)` 与 `ErrorState(title?, children)` | `<ErrorState>{t('loadFailed')}</ErrorState>` |
| [data-table.tsx](../../apps/frontend/src/components/ui/data-table.tsx) | 泛型只读渲染组合，接收 `label`、`rows`、`columns`、`rowKey`、`empty`。列描述由调用方指定 `key`、`label`、`render` | `<DataTable label={t('records')} rows={rows} columns={columns} rowKey={(row) => row.id} empty={t('empty')} />` |
| [diff-editor.tsx](../../apps/frontend/src/components/ui/diff-editor.tsx) | 比较只读对象快照，接收 `before`、`after`、两列文案、区域 `label`、`empty` | `<DiffEditor before={before} after={after} beforeLabel={t('before')} afterLabel={t('after')} label={t('change')} empty={t('empty')} />` |
| [entity-id.tsx](../../apps/frontend/src/components/ui/entity-id.tsx) | 业务编号与展开式技术 ID，接收字符串 `value`，支持复制 | `<BusinessNumber value={row.business_number} />` 或 `<TechnicalID value={row.id} />` |
| [language-menu.tsx](../../apps/frontend/src/components/ui/language-menu.tsx) | 语言菜单，读取 i18n 上下文 | `<LanguageMenu />` |
| [theme-menu.tsx](../../apps/frontend/src/components/ui/theme-menu.tsx) | 浅色、深色与跟随系统菜单，读取主题偏好 | `<ThemeMenu />` |
| [localization-preview.tsx](../../apps/frontend/src/components/ui/localization-preview.tsx) | 组件展示和 Storybook 使用的本地化格式样例 | `<LocalizationPreview />` |
| [feedback.stories.tsx](../../apps/frontend/src/components/ui/feedback.stories.tsx) | 反馈、操作与格式的可执行样例 | Storybook 打开对应条目切换语言与主题 |
| [list-management.stories.tsx](../../apps/frontend/src/components/ui/list-management.stories.tsx) | 列表模式隔离样例，覆盖正常、加载、空与失败 | Storybook 打开 `VERIX/Patterns/List management` |

## 资产审计

| 资产或问题 | 本批结论 |
|---|---|
| 跨业务共享首层工具 | `Button`、Dialog、DropdownMenu、反馈组件、DataTable 与实体 ID 已有多个 feature 调用，目录列出这些资产。工作台、组件展示和 Storybook 提供应用上下文或隔离预览 |
| 表单重复与反馈差异 | 角色、用户、配置、审计、任务表单已有共同的 `.role-input` 外观。字段标签、内联错误和提交失败处理的实现分散于各 feature。复制新表单前先对照编辑模式与验收清单，实际出现稳定重复时再提取组件 |
| 搜索筛选与分页缺口 | 审计及任务有近似工具栏与分页结构，用户目录及其筛选受各自查询和权限约束。公共表格提供呈现和空态，现有 feature 继续拥有查询行为 |
| 叠层样式重复 | 现有 Dialog 与 Dropdown 使用同一层级，跳转主内容链接位于更高层。把共同的层级和遮罩值收敛到样式源，沿用已验收的计算值 |
| 状态组合 | 页面已有加载、空白、错误与全局通知接口，异步失败与编辑焦点仍需按页面测试。最小复用样例覆盖列表、编辑对话框和异常反馈 |

## 现有模式与复用关系

- 输入、搜索、筛选与选择使用有标签的原生 input、textarea、select 和共享 `.role-input` 控件样式。浏览器的键盘语义由原生元素提供。动作菜单复用 DropdownMenu。
- 反馈组合内部复用 Alert、Empty、Skeleton。表格分页、筛选、远端排序与批量行为由 feature 拥有。审计和任务页提供已有工具栏与分页示例。
- 页面标题与内容容器使用 `.page`、`.page-title`、`.page-description`、`.page-section`、`.page-card`。更多结构见[页面模式](PAGE-PATTERNS.md)。
- 表单用原生约束和现有业务校验，使用 `label` 关联字段，错误用 `aria-invalid` 和 `aria-describedby` 关联文本。参考角色编辑和账号字段。
- 操作通知使用根级 `ToastProvider`/`useToast`（自建组件，未引入 Sonner）。可恢复错误和字段错误保留在相关区域内。危险操作复用 `ConfirmDialog` 组合，功能模块负责动作权限、影响说明、等待状态及取消和确认。
- `components/ui` 层承载无业务依赖的原语与通用组合，角色分配、任务详情等业务组件属于其 feature。新增共享组件先核对已有组合和真实调用场景。
- 用 `pnpm --filter @verix/frontend storybook` 在本机预览，配合组件展示页核对应用上下文。运行 `make test-storybook` 检查列表模式的交互与无障碍。新增公共组件同时提供本目录入口、参数示例及测试。

## 质量工程工作台

| 源码 | 用途 | 可执行示例 |
|---|---|---|
| [quality-chart.tsx](../../apps/frontend/src/components/ui/quality-chart.tsx) | 标准化质量数据可视化。调用方传入时序数据、图形种类、状态和本地化标签 | [QualityChart Story](../../apps/frontend/src/components/ui/quality-chart.stories.tsx) |
| [workspace-panels.tsx](../../apps/frontend/src/components/ui/workspace-panels.tsx) | 响应式可调工作台。调用方提供各面板的内容、标题和初始尺寸 | [Workspace Story](../../apps/frontend/src/components/ui/workspace.stories.tsx) |
| [workspace-inspection.tsx](../../apps/frontend/src/components/ui/workspace-inspection.tsx) | 日志及属性检查。调用方提供日志等级、行数据和详情区域 | [Workspace Story](../../apps/frontend/src/components/ui/workspace.stories.tsx) |
| [form-field.tsx](../../apps/frontend/src/components/ui/form-field.tsx) | 共享字段标签、提示与错误关联，复用原生输入语义 | [FormField Story](../../apps/frontend/src/components/ui/form-field.stories.tsx) |

## 平台管理组合

| 资产 | 参数与用法 |
|---|---|
| [management-display.tsx](../../apps/frontend/src/components/ui/management-display.tsx) | `ManagementCard(children)` 沿用页面卡片间距；`MetricCard(label, value, icon, tone?)` 显示模块提供的指标；`StatusLabel(tone?, children)` 同时提供语义色和状态文字；`ManagementFilterBar(label, children, actions?)` 放置已经标注的搜索与筛选控件，模块负责筛选及重置。 |
| [dialog.tsx](../../apps/frontend/src/components/ui/dialog.tsx) | `<DialogContent placement="inline-end">` 将详情放到阅读方向末端，复用 Dialog 的关闭和焦点管理。配合 `DialogTrigger`、`DialogTitle` 和 `DialogDescription`。默认仍为居中。 |

现有 DataTable 承担列表结果，配置表单、角色目录与健康卡片仅选用所需资产。[平台管理母版和参数示例](PAGE-PATTERNS.md#orbit-平台管理布局模板)
