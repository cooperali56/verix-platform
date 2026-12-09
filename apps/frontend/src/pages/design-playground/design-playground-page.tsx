import {
  Activity,
  ArrowRight,
  Layers,
  Plus,
  ShieldCheck,
  Trash2,
} from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'

import {
  Alert,
  Button,
  Checkbox,
  EmptyState,
  ErrorState,
  FormField,
  Input,
  Link,
  MetricCard,
  PasswordInput,
  Skeleton,
  Spinner,
  StatusBadge,
  ThemeToggle,
  useToast,
  type StatusTone,
} from '@/design-system'
import { useDocumentTitle } from '@/shared/lib/use-document-title'

import { designAssets } from './asset-registry'

import styles from './design-playground-page.module.css'

const colorTokens = [
  ['--vx-color-surface-0', 'Surface 0 · 应用底'],
  ['--vx-color-surface-1', 'Surface 1 · 工作区'],
  ['--vx-color-surface-2', 'Surface 2 · 卡片'],
  ['--vx-color-surface-3', 'Surface 3 · 表头/控件'],
  ['--vx-color-surface-4', 'Surface 4 · 抽屉/菜单'],
  ['--vx-color-bg-canvas', '页面背景'],
  ['--vx-color-bg-sidebar', '侧栏背景'],
  ['--vx-color-bg-surface', '内容面'],
  ['--vx-color-bg-hover', '悬停背景'],
  ['--vx-color-border-subtle', '装饰边框'],
  ['--vx-color-border-control', '控件边框'],
  ['--vx-color-text-primary', '主要文字'],
  ['--vx-color-text-secondary', '次要文字'],
  ['--vx-color-accent-default', '品牌主色'],
  ['--vx-color-accent-hover', '品牌悬停'],
  ['--vx-color-accent-active', '品牌按下'],
  ['--vx-color-accent-border', '主操作边界'],
  ['--vx-color-accent-foreground', '品牌前景'],
  ['--vx-color-accent-auxiliary', '品牌辅助色'],
  ['--vx-color-link', '链接色'],
  ['--vx-color-link-hover', '链接悬停'],
  ['--vx-color-focus-ring', '焦点环'],
  ['--vx-color-on-brand', '品牌区文字'],
  ['--vx-color-on-brand-muted', '品牌区辅助文字'],
] as const

const statusTokens = [
  ['--vx-color-status-success', '成功'],
  ['--vx-color-status-failure', '失败'],
  ['--vx-color-status-warning', '警告'],
  ['--vx-color-status-info', '信息'],
  ['--vx-color-status-running', '运行'],
  ['--vx-color-status-intelligence', '智能'],
  ['--vx-color-status-neutral', '中性'],
] as const

const spacingTokens = [
  ['--vx-space-1', '4'],
  ['--vx-space-2', '8'],
  ['--vx-space-3', '12'],
  ['--vx-space-4', '16'],
  ['--vx-space-5', '24'],
  ['--vx-space-6', '32'],
  ['--vx-space-7', '40'],
  ['--vx-space-8', '48'],
  ['--vx-space-9', '64'],
] as const

const statusBadges: Array<{ tone: StatusTone; label: string }> = [
  { tone: 'success', label: '已完成' },
  { tone: 'failure', label: '失败' },
  { tone: 'warning', label: '待处理' },
  { tone: 'running', label: '运行中' },
  { tone: 'info', label: '信息' },
  { tone: 'intelligence', label: '智能' },
  { tone: 'neutral', label: '未开始' },
]

export function DesignPlaygroundPage() {
  useDocumentTitle('Design System Playground · VERIX')
  const { toast } = useToast()
  const [density, setDensity] = useState('standard')
  const [buttonVariant, setButtonVariant] = useState<
    'primary' | 'secondary' | 'ghost' | 'danger'
  >('primary')
  const [buttonSize, setButtonSize] = useState<'sm' | 'md' | 'xl'>('md')
  const [buttonLoading, setButtonLoading] = useState(false)

  useEffect(() => {
    const previous = document.documentElement.dataset.density
    document.documentElement.dataset.density = density
    return () => {
      if (previous) document.documentElement.dataset.density = previous
      else delete document.documentElement.dataset.density
    }
  }, [density])

  return (
    <div className={styles.page}>
      <header className={styles.topbar}>
        <div className={styles.brand}>
          <span className={styles.brandMark} aria-hidden="true">
            V
          </span>
          <span className={styles.brandCopy}>
            <strong>VERIX Design System</strong>
            <span>Phase 01 · 开发专用预览</span>
          </span>
        </div>
        <div className={styles.topbarActions}>
          <StatusBadge tone="running">开发专用</StatusBadge>
          <select
            className={styles.densitySelect}
            aria-label="预览密度"
            value={density}
            onChange={(event) => setDensity(event.target.value)}
          >
            <option value="standard">标准密度</option>
            <option value="compact">紧凑密度</option>
            <option value="comfortable">舒适密度</option>
          </select>
          <ThemeToggle />
          <Link href="/" variant="standalone">
            返回基座
          </Link>
        </div>
      </header>

      <div className={styles.layout}>
        <nav className={styles.toc} aria-label="预览目录">
          <p className={styles.tocTitle}>目录</p>
          <a href="#assets">资产登记</a>
          <a href="#colors">色彩</a>
          <a href="#typography">文字层级</a>
          <a href="#spacing">间距与尺寸</a>
          <a href="#metrics">统计卡片</a>
          <a href="#controls">表单控件</a>
          <a href="#component-lab">组件实验室</a>
          <a href="#feedback">状态与反馈</a>
          <a href="#states">空状态与异常</a>
        </nav>

        <main id="main" className={styles.content}>
          <header className={styles.intro}>
            <p className={styles.eyebrow}>DESIGN SYSTEM 1.0</p>
            <h1>VERIX 设计系统</h1>
            <p>
              暖沙陶灰 × 焦糖浓棕 ×
              电光青柠。默认深色、支持浅色；低密度、中文、单侧栏方向。所有展示使用语义
              Token，不复制 Frontend 1.0 的页面实现。
            </p>
            <div className={styles.introActions}>
              <Button
                leadingIcon={Plus}
                onClick={() =>
                  toast({
                    tone: 'success',
                    title: '组件已就绪',
                    description: '该操作仅用于预览反馈，不写入任何业务数据。',
                  })
                }
              >
                触发预览提示
              </Button>
              <span className={styles.note}>
                开发专用，不作为生产业务入口。
              </span>
            </div>
          </header>

          <Section
            id="assets"
            title="资产登记"
            description="直接来自组件注册表的 41 个公共组件；成熟度用于 Design Lab 审查，不改变生产权限。"
          >
            <div className={styles.assetSummary}>
              <strong>{designAssets.length}</strong> 个组件 ·{' '}
              {
                designAssets.filter((item) => item.maturity === 'Accepted')
                  .length
              }{' '}
              Accepted ·{' '}
              {
                designAssets.filter((item) => item.maturity === 'Proposed')
                  .length
              }{' '}
              Proposed
            </div>
            <div className={styles.assetGrid}>
              {designAssets.map((item) => (
                <div
                  className={styles.assetCard}
                  key={`${item.kind}-${item.name}`}
                >
                  <div>
                    <strong>{item.name}</strong>
                    <span className={styles.note}>{item.kind}</span>
                  </div>
                  <StatusBadge
                    tone={
                      item.maturity === 'Accepted'
                        ? 'success'
                        : item.maturity === 'Deprecated'
                          ? 'warning'
                          : 'neutral'
                    }
                  >
                    {item.maturity}
                  </StatusBadge>
                  <code>{item.path}</code>
                </div>
              ))}
            </div>
          </Section>

          <Section
            id="colors"
            title="色彩与语义"
            description="品牌色、表面、边框、文字和状态色均通过语义 Token 使用。"
          >
            <div className={styles.swatchGrid}>
              {colorTokens.map(([token, label]) => (
                <ColorSwatch key={token} token={token} label={label} />
              ))}
            </div>
            <h3 className={styles.subheading}>状态色</h3>
            <div className={styles.swatchGrid}>
              {statusTokens.map(([token, label]) => (
                <ColorSwatch key={token} token={token} label={label} />
              ))}
            </div>
            <div className={styles.pairRow}>
              <span className={styles.pairSample} data-sample="accent">
                品牌主色 / 前景
              </span>
              <span className={styles.pairSample} data-sample="surface">
                内容面 / 主要文字
              </span>
              <span className={styles.pairSample} data-sample="muted">
                次要文字 / 页面背景
              </span>
              <span className={styles.pairSample} data-sample="brand">
                焦糖品牌区 / 高对比文字
              </span>
              <span className={styles.pairSample} data-sample="aux">
                品牌辅助色 / 页面背景
              </span>
            </div>
            <p className={styles.note}>
              目标 WCAG
              AA。自动检查覆盖可检测的对比度与语义问题，最终视觉仍以人工验收为准。
            </p>
          </Section>

          <Section
            id="metrics"
            title="统计卡片"
            description="统计卡片统一使用语义变体；背景低饱和、边框与图标容器同色系，数字使用可读强调色。"
          >
            <div className={styles.metricGrid}>
              <MetricCard
                variant="primary"
                label="Action"
                value="128"
                hint="主行动指标"
                icon={Activity}
              />
              <MetricCard
                variant="information"
                label="Information"
                value="5"
                hint="系统与模块信息"
                icon={Layers}
              />
              <MetricCard
                variant="success"
                label="Success"
                value="96%"
                hint="健康或完成率"
                icon={ShieldCheck}
              />
              <MetricCard
                variant="warning"
                label="Warning"
                value="7"
                hint="需关注事项"
                icon={ShieldCheck}
              />
              <MetricCard
                variant="danger"
                label="Danger"
                value="3"
                hint="失败或风险"
                icon={ShieldCheck}
              />
              <MetricCard
                variant="intelligence"
                label="Intelligence"
                value="12"
                hint="AI/智能能力"
                icon={Activity}
              />
            </div>
          </Section>

          <Section
            id="typography"
            title="字体与文字层级"
            description="中文系统无衬线回退；页面标题 26、区域标题 20、内容标题 16、正文 14、辅助 12–13。"
          >
            <div className={styles.typeList}>
              <TypeSample
                className={styles.typeDisplay}
                token="--vx-text-display"
              >
                工作台标题
              </TypeSample>
              <TypeSample className={styles.typePage} token="--vx-text-page">
                页面标题
              </TypeSample>
              <TypeSample
                className={styles.typeSection}
                token="--vx-text-section"
              >
                区域标题
              </TypeSample>
              <TypeSample
                className={styles.typeContent}
                token="--vx-text-content"
              >
                内容标题
              </TypeSample>
              <TypeSample className={styles.typeBody} token="--vx-text-body">
                正文用于说明任务、状态和必要上下文。
              </TypeSample>
              <TypeSample
                className={styles.typeCaption}
                token="--vx-text-caption"
              >
                辅助文字用于时间、提示和补充说明。
              </TypeSample>
              <code className={styles.code}>const theme = 'dark'</code>
            </div>
          </Section>

          <Section
            id="spacing"
            title="间距、圆角与尺寸"
            description="4px 网格。控件默认 40px，大号 48px；容器圆角 6/8/12。"
          >
            <div className={styles.spacingList}>
              {spacingTokens.map(([token, label]) => (
                <div className={styles.spacingRow} key={token}>
                  <span
                    className={styles.spacingBar}
                    style={{ width: `var(${token})` }}
                  />
                  <code>{token}</code>
                  <span className={styles.note}>{label}px</span>
                </div>
              ))}
            </div>
            <div className={styles.sizeRow}>
              <div className={styles.radiusSample} data-size="sm">
                radius 6
              </div>
              <div className={styles.radiusSample} data-size="md">
                radius 8
              </div>
              <div className={styles.radiusSample} data-size="lg">
                radius 12
              </div>
              <div className={styles.controlHeightSample} data-size="sm">
                32
              </div>
              <div className={styles.controlHeightSample} data-size="md">
                40
              </div>
              <div className={styles.controlHeightSample} data-size="lg">
                48
              </div>
            </div>
          </Section>

          <Section
            id="controls"
            title="表单控件"
            description="覆盖默认、悬停、聚焦、禁用、加载和错误状态；键盘焦点使用统一焦点环。"
          >
            <h3 className={styles.subheading}>按钮</h3>
            <div className={styles.demoGrid}>
              <Demo label="变体">
                <div className={styles.row}>
                  <Button>主要按钮</Button>
                  <Button variant="secondary">次要按钮</Button>
                  <Button variant="ghost">幽灵按钮</Button>
                  <Button variant="danger" leadingIcon={Trash2}>
                    危险按钮
                  </Button>
                </div>
              </Demo>
              <Demo label="尺寸">
                <div className={styles.row}>
                  <Button size="sm">小号</Button>
                  <Button size="md">默认</Button>
                  <Button size="lg">大号</Button>
                </div>
              </Demo>
              <Demo label="加载与禁用">
                <div className={styles.row}>
                  <Button loading>正在保存</Button>
                  <Button disabled>不可用</Button>
                  <Button variant="secondary" disabled leadingIcon={Plus}>
                    不可用次要
                  </Button>
                </div>
              </Demo>
              <Demo label="带图标">
                <div className={styles.row}>
                  <Button trailingIcon={ArrowRight}>继续</Button>
                  <Button variant="secondary" leadingIcon={Plus}>
                    新建
                  </Button>
                </div>
              </Demo>
            </div>

            <h3 className={styles.subheading}>输入与表单字段</h3>
            <div className={styles.formGrid}>
              <FormField
                id="demo-name"
                label="项目名称"
                hint="用于列表和详情页的显示名称。"
              >
                <Input placeholder="例如：客户门户" autoComplete="off" />
              </FormField>
              <FormField
                id="demo-key"
                label="工作区标识"
                error="只能使用小写字母、数字和连字符。"
                required
              >
                <Input defaultValue="Verix Demo" invalid autoComplete="off" />
              </FormField>
              <FormField
                id="demo-password"
                label="密码"
                hint="至少 12 个字符；使用显示/隐藏按钮检查状态。"
                required
              >
                <PasswordInput placeholder="输入密码" />
              </FormField>
              <FormField
                id="demo-disabled"
                label="只读字段"
                hint="禁用状态保留可读性。"
              >
                <Input defaultValue="不可编辑" disabled autoComplete="off" />
              </FormField>
            </div>

            <h3 className={styles.subheading}>复选框</h3>
            <div className={styles.formGrid}>
              <Checkbox
                id="demo-checkbox"
                label="接收任务通知"
                description="只在你参与的流程发生变化时提醒。"
                defaultChecked
              />
              <Checkbox
                id="demo-checkbox-disabled"
                label="自动归档"
                description="禁用状态不可操作。"
                disabled
              />
              <Checkbox
                id="demo-checkbox-error"
                label="接受使用条款"
                error="需要确认后才能继续。"
              />
            </div>
          </Section>

          <Section
            id="component-lab"
            title="组件实验室"
            description="直接调整真实公共组件的 Props；状态切换仅影响当前预览。"
          >
            <div className={styles.demoGrid}>
              <label className={styles.note}>
                变体
                <select
                  className={styles.densitySelect}
                  value={buttonVariant}
                  onChange={(event) =>
                    setButtonVariant(
                      event.target.value as
                        'primary' | 'secondary' | 'ghost' | 'danger',
                    )
                  }
                >
                  <option value="primary">Primary</option>
                  <option value="secondary">Secondary</option>
                  <option value="ghost">Ghost</option>
                  <option value="danger">Danger</option>
                </select>
              </label>
              <label className={styles.note}>
                尺寸
                <select
                  className={styles.densitySelect}
                  value={buttonSize}
                  onChange={(event) =>
                    setButtonSize(event.target.value as 'sm' | 'md' | 'xl')
                  }
                >
                  <option value="sm">sm</option>
                  <option value="md">md</option>
                  <option value="xl">xl</option>
                </select>
              </label>
              <Checkbox
                label="加载态"
                checked={buttonLoading}
                onChange={(event) => setButtonLoading(event.target.checked)}
              />
              <Button
                variant={buttonVariant}
                size={buttonSize}
                loading={buttonLoading}
              >
                预览操作
              </Button>
            </div>
          </Section>

          <Section
            id="feedback"
            title="状态标签与反馈"
            description="状态通过文字与位置共同表达，不仅依赖颜色。"
          >
            <h3 className={styles.subheading}>状态标签</h3>
            <div className={styles.row}>
              {statusBadges.map((item) => (
                <StatusBadge key={item.tone} tone={item.tone}>
                  {item.label}
                </StatusBadge>
              ))}
            </div>

            <h3 className={styles.subheading}>加载状态</h3>
            <div className={styles.row}>
              <Spinner size="sm" label="小号加载" showLabel />
              <Spinner size="md" label="中号加载" showLabel />
              <Spinner size="lg" label="大号加载" showLabel />
            </div>

            <h3 className={styles.subheading}>骨架屏</h3>
            <div className={styles.skeletonGrid}>
              <div className={styles.skeletonGroup}>
                <Skeleton lines={3} />
              </div>
              <Skeleton variant="circle" />
              <Skeleton variant="rect" />
            </div>

            <h3 className={styles.subheading}>消息提示</h3>
            <div className={styles.alertStack}>
              <Alert
                tone="info"
                title="信息"
                description="普通说明、上下文或可操作提示。"
              />
              <Alert
                tone="success"
                title="已完成"
                description="操作成功完成。"
              />
              <Alert
                tone="warning"
                title="需要确认"
                description="继续前请检查关键设置。"
              />
              <Alert
                tone="danger"
                title="操作失败"
                description="服务返回错误。请重试或联系维护者。"
              />
            </div>

            <h3 className={styles.subheading}>Toast</h3>
            <div className={styles.row}>
              <Button
                variant="secondary"
                onClick={() =>
                  toast({
                    tone: 'info',
                    title: '信息提示',
                    description: '这是一条预览消息。',
                  })
                }
              >
                信息提示
              </Button>
              <Button
                variant="secondary"
                onClick={() =>
                  toast({
                    tone: 'success',
                    title: '保存成功',
                    description: '预览操作已完成。',
                  })
                }
              >
                成功提示
              </Button>
              <Button
                variant="secondary"
                onClick={() =>
                  toast({
                    tone: 'warning',
                    title: '需要确认',
                    description: '该操作需要进一步确认。',
                  })
                }
              >
                警告提示
              </Button>
              <Button
                variant="secondary"
                onClick={() =>
                  toast({
                    tone: 'danger',
                    title: '操作失败',
                    description: '这是一条失败提示。',
                  })
                }
              >
                失败提示
              </Button>
            </div>
          </Section>

          <Section
            id="states"
            title="空状态与异常"
            description="空状态说明原因和下一步；异常状态提供重试与请求编号，不暴露内部错误。"
          >
            <div className={styles.stateGrid}>
              <div className={styles.statePanel}>
                <EmptyState
                  title="还没有项目"
                  description="创建第一个项目后，这里会显示真实数据。"
                  action={
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() =>
                        toast({
                          tone: 'info',
                          title: '预览操作',
                          description: '本阶段未接入业务写入。',
                        })
                      }
                    >
                      创建示例
                    </Button>
                  }
                />
              </div>
              <div className={styles.statePanel}>
                <ErrorState
                  title="内容加载失败"
                  description="预览中的异常状态；真实页面会展示统一错误信息和重试入口。"
                  requestId="demo-request-01"
                  onRetry={() =>
                    toast({ tone: 'info', title: '已重新请求（预览）' })
                  }
                />
              </div>
            </div>
          </Section>

          <footer className={styles.footer}>
            <span>VERIX Frontend 2.0 · Phase 01</span>
            <span>本页仅在开发环境注册，不作为生产业务入口。</span>
          </footer>
        </main>
      </div>
    </div>
  )
}

function Section({
  id,
  title,
  description,
  children,
}: {
  id: string
  title: string
  description: string
  children: ReactNode
}) {
  return (
    <section id={id} className={styles.section} aria-labelledby={`${id}-title`}>
      <header className={styles.sectionHeader}>
        <h2 id={`${id}-title`}>{title}</h2>
        <p>{description}</p>
      </header>
      {children}
    </section>
  )
}

function Demo({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className={styles.demo}>
      <p className={styles.demoLabel}>{label}</p>
      {children}
    </div>
  )
}

function ColorSwatch({ token, label }: { token: string; label: string }) {
  return (
    <div className={styles.swatch}>
      <span
        className={styles.swatchColor}
        style={{ background: `var(${token})` }}
      />
      <span className={styles.swatchMeta}>
        <strong>{label}</strong>
        <code>{token}</code>
      </span>
    </div>
  )
}

function TypeSample({
  className,
  token,
  children,
}: {
  className?: string
  token: string
  children: ReactNode
}) {
  return (
    <div className={styles.typeSample}>
      <p className={className}>{children}</p>
      <code>{token}</code>
    </div>
  )
}
