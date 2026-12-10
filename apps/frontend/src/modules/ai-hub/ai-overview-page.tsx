import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
} from 'react'
import { Plus, RefreshCw, Zap } from 'lucide-react'

import {
  Button,
  Drawer,
  EmptyState,
  ErrorState,
  Input,
  SegmentedControl,
  Skeleton,
  StatusBadge,
  type StatusTone,
  useToast,
} from '@/design-system'
import { hasPermission, useAuth } from '@/modules/auth'
import { isApiError, userMessage } from '@/shared/api/errors'
import { formatShortTimestamp } from '@/shared/lib/date-time'
import { useDocumentTitle } from '@/shared/lib/use-document-title'

import {
  ASSET_KIND_LABELS,
  createModelResource,
  isRunFailure,
  isRunSuccess,
  loadGlobalAiSnapshot,
  normalizeAssetKind,
  readAssetModel,
  readResourceModelName,
  readResourceProvider,
  readRunDuration,
  runStatusLabel,
  testModelResource,
  type AiAsset,
  type AiResource,
  type AiRun,
  type AssetKind,
  type GlobalAiSnapshot,
} from './api'
import styles from './ai-overview.module.css'

type RangeDays = '7d' | '14d'
type AssetFilter = 'all' | AssetKind

const RANGE_OPTIONS = [
  { value: '7d', label: '近 7 天' },
  { value: '14d', label: '近 14 天' },
] as const

const ASSET_FILTER_OPTIONS = [
  { value: 'all', label: '全部' },
  { value: 'agent', label: '智能体' },
  { value: 'workflow', label: '工作流' },
  { value: 'skill', label: '技能' },
  { value: 'tool', label: '工具' },
] as const

const KIND_TONE: Record<AssetKind, StatusTone> = {
  agent: 'intelligence',
  workflow: 'warning',
  skill: 'info',
  tool: 'success',
}

const KIND_DOT: Record<AssetKind, string> = {
  agent: styles.dotBerry ?? '',
  workflow: styles.dotMarigold ?? '',
  skill: styles.dotCobalt ?? '',
  tool: styles.dotViridian ?? '',
}

const KIND_ARC: Record<AssetKind, string> = {
  agent: styles.arcAgent ?? '',
  workflow: styles.arcWorkflow ?? '',
  skill: styles.arcSkill ?? '',
  tool: styles.arcTool ?? '',
}

type DayBucket = {
  key: string
  label: string
  ok: number
  fail: number
}

function buildRunSeries(runs: AiRun[], days: number): DayBucket[] {
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const buckets: DayBucket[] = []
  const map = new Map<string, DayBucket>()

  for (let i = days - 1; i >= 0; i -= 1) {
    const d = new Date(today)
    d.setDate(today.getDate() - i)
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
    const label = `${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
    const bucket = { key, label, ok: 0, fail: 0 }
    buckets.push(bucket)
    map.set(key, bucket)
  }

  for (const run of runs) {
    const parsed = new Date(run.created_at)
    if (Number.isNaN(parsed.getTime())) continue
    const key = `${parsed.getFullYear()}-${String(parsed.getMonth() + 1).padStart(2, '0')}-${String(parsed.getDate()).padStart(2, '0')}`
    const bucket = map.get(key)
    if (!bucket) continue
    if (isRunFailure(run.status)) {
      bucket.fail += 1
    } else {
      bucket.ok += 1
    }
  }

  return buckets
}

function runStatusTone(status: string): StatusTone {
  if (isRunSuccess(status)) return 'success'
  if (isRunFailure(status)) return 'failure'
  const lower = status.toLowerCase()
  if (lower === 'running') return 'running'
  if (lower === 'queued') return 'info'
  return 'neutral'
}

function QuickModelForm({
  projectId,
  onCancel,
  onCreated,
}: {
  projectId: string
  onCancel: () => void
  onCreated: () => void
}) {
  const { toast } = useToast()
  const [name, setName] = useState('')
  const [provider, setProvider] = useState('openai_compatible')
  const [model, setModel] = useState('')
  const [baseUrl, setBaseUrl] = useState('')
  const [apiKey, setApiKey] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!name.trim() || !model.trim()) {
      setError('请填写通道名称和模型标识。')
      return
    }
    setError(null)
    setSaving(true)
    try {
      await createModelResource({
        project_id: projectId,
        name: name.trim(),
        config: {
          provider: provider.trim(),
          model: model.trim(),
          ...(baseUrl.trim() ? { base_url: baseUrl.trim() } : {}),
          ...(apiKey.trim() ? { api_key: apiKey.trim() } : {}),
        },
      })
      toast(`已接入模型通道「${name.trim()}」`, 'success')
      onCreated()
    } catch (caught) {
      const msg = userMessage(caught, '创建模型通道失败。')
      setError(msg)
      toast(msg, 'error')
    } finally {
      setSaving(false)
    }
  }

  return (
    <form className={styles.formStack} onSubmit={handleSubmit} noValidate>
      <Input
        label="通道名称"
        placeholder="例如 Gemini 2.5 Pro 主通道"
        value={name}
        disabled={saving}
        error={error ?? undefined}
        onChange={(event) => setName(event.target.value)}
      />
      <Input
        label="服务商标识"
        placeholder="例如 google / openai / deepseek"
        value={provider}
        disabled={saving}
        onChange={(event) => setProvider(event.target.value)}
      />
      <Input
        label="模型标识"
        placeholder="例如 gemini-2.5-pro / deepseek-chat"
        value={model}
        disabled={saving}
        onChange={(event) => setModel(event.target.value)}
      />
      <Input
        label="Base URL（可选）"
        placeholder="https://api.example.com/v1"
        value={baseUrl}
        disabled={saving}
        onChange={(event) => setBaseUrl(event.target.value)}
      />
      <Input
        label="API Key（可选）"
        type="password"
        passwordToggle
        placeholder="sk-..."
        value={apiKey}
        disabled={saving}
        onChange={(event) => setApiKey(event.target.value)}
      />
      <div
        className={styles.headActions}
        style={{ justifyContent: 'flex-end' }}
      >
        <Button
          variant="secondary"
          size="sm"
          onClick={onCancel}
          disabled={saving}
        >
          取消
        </Button>
        <Button type="submit" variant="vermilion" size="sm" loading={saving}>
          保存模型通道
        </Button>
      </div>
    </form>
  )
}

export function AiOverviewPage() {
  useDocumentTitle('AI Hub · VERIX')
  const { state } = useAuth()
  const { toast } = useToast()

  const authUser = state.status === 'authenticated' ? state.user : null
  const canReadResources = hasPermission(authUser, 'ai:resource:read')
  const canWriteResources = hasPermission(authUser, 'ai:resource:write')
  const canReadAssets = hasPermission(authUser, 'ai:asset:read')
  const canReadRuns = hasPermission(authUser, 'ai:run:read')

  const [snapshot, setSnapshot] = useState<GlobalAiSnapshot>({
    defaultProjectId: null,
    models: [],
    assets: [],
    runs: [],
  })
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState<{
    message: string
    requestId?: string
  } | null>(null)
  const [tick, setTick] = useState(0)

  const [range, setRange] = useState<RangeDays>('7d')
  const [assetFilter, setAssetFilter] = useState<AssetFilter>('all')
  const [selectedAsset, setSelectedAsset] = useState<AiAsset | null>(null)
  const [selectedRun, setSelectedRun] = useState<AiRun | null>(null)
  const [addModelOpen, setAddModelOpen] = useState(false)
  const [testingModelId, setTestingModelId] = useState<string | null>(null)
  const [modelLatency, setModelLatency] = useState<Record<string, string>>({})

  const reload = useCallback(() => {
    setRefreshing(true)
    setTick((current) => current + 1)
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    loadGlobalAiSnapshot(
      { canReadResources, canReadAssets, canReadRuns },
      controller.signal,
    )
      .then((data) => {
        setSnapshot(data)
        setError(null)
        setLoading(false)
        setRefreshing(false)
      })
      .catch((caught: unknown) => {
        if (controller.signal.aborted) return
        setError({
          message: userMessage(caught, '无法加载 AI Hub 全局总览数据。'),
          requestId: isApiError(caught) ? caught.requestId : undefined,
        })
        setLoading(false)
        setRefreshing(false)
      })
    return () => controller.abort()
  }, [canReadAssets, canReadResources, canReadRuns, tick])

  const { models, assets, runs } = snapshot
  const enabledModels = models.filter((item) => item.enabled).length
  const publishedAssets = assets.filter(
    (item) => item.status.toLowerCase() === 'published',
  ).length

  const series = useMemo(
    () => buildRunSeries(runs, range === '7d' ? 7 : 14),
    [range, runs],
  )
  const rangeTotalRuns = series.reduce(
    (sum, item) => sum + item.ok + item.fail,
    0,
  )
  const rangeOkRuns = series.reduce((sum, item) => sum + item.ok, 0)
  const finishedRuns = runs.filter(
    (item) => isRunSuccess(item.status) || isRunFailure(item.status),
  )
  const globalPassRate =
    finishedRuns.length > 0
      ? (
          (finishedRuns.filter((item) => isRunSuccess(item.status)).length /
            finishedRuns.length) *
          100
        ).toFixed(1)
      : '—'
  const globalPassPct =
    finishedRuns.length > 0
      ? Math.round(
          (finishedRuns.filter((item) => isRunSuccess(item.status)).length /
            finishedRuns.length) *
            100,
        )
      : 0

  const maxDay = Math.max(4, ...series.map((item) => item.ok + item.fail))
  const ceilMax = Math.ceil(maxDay / 4) * 4

  const assetCounts = useMemo(() => {
    const counts: Record<AssetKind, number> = {
      agent: 0,
      workflow: 0,
      skill: 0,
      tool: 0,
    }
    for (const asset of assets) {
      counts[normalizeAssetKind(asset.type)] += 1
    }
    return counts
  }, [assets])

  const filteredAssets = useMemo(
    () =>
      assets.filter(
        (asset) =>
          assetFilter === 'all' ||
          normalizeAssetKind(asset.type) === assetFilter,
      ),
    [assetFilter, assets],
  )

  async function handleTestModel(resource: AiResource) {
    setTestingModelId(resource.id)
    try {
      const result = await testModelResource(resource.project_id, resource.id)
      const ms = result.measured_ms
      setModelLatency((prev) => ({ ...prev, [resource.id]: `${ms}ms` }))
      toast(`${readResourceModelName(resource)} 连通正常 (${ms}ms)`, 'success')
    } catch (caught) {
      toast(userMessage(caught, '模型连通性测试失败。'), 'error')
    } finally {
      setTestingModelId(null)
    }
  }

  const donutRadius = 64
  const donutCircum = 2 * Math.PI * donutRadius
  const donutKinds: AssetKind[] = ['agent', 'workflow', 'skill', 'tool']
  const donutSegments = donutKinds.reduce<
    { kind: AssetKind; length: number; offset: number }[]
  >((acc, kind) => {
    const prevEnd = acc.reduce((sum, item) => sum + item.length, 0)
    const length =
      assets.length > 0 ? (assetCounts[kind] / assets.length) * donutCircum : 0
    acc.push({ kind, length, offset: prevEnd })
    return acc
  }, [])

  return (
    <div className={styles.page}>
      <header className={styles.pageHead}>
        <div className={styles.headLeft}>
          <h1 className={styles.pageTitle}>AI Hub</h1>
        </div>
        <div className={styles.headActions}>
          <Button
            variant="secondary"
            size="sm"
            leadingIcon={RefreshCw}
            loading={refreshing}
            onClick={reload}
          >
            刷新
          </Button>
          {canWriteResources && snapshot.defaultProjectId ? (
            <Button
              variant="vermilion"
              size="sm"
              leadingIcon={Plus}
              onClick={() => setAddModelOpen(true)}
            >
              接入 LLM 模型
            </Button>
          ) : null}
        </div>
      </header>

      {error ? (
        <div className={`${styles.card} ${styles.pad}`}>
          <ErrorState
            title={error.message}
            requestId={error.requestId}
            onRetry={reload}
          />
        </div>
      ) : loading ? (
        <div className={`${styles.card} ${styles.pad}`}>
          <Skeleton lines={6} />
        </div>
      ) : (
        <>
          {canReadResources && models.length === 0 ? (
            <section className={styles.alertStrip} role="status">
              <div className={styles.alertLeft}>
                <span className={styles.inkBadgeErr}>待配置 LLM</span>
                <span className={styles.alertTitle}>
                  请先接入至少 1 个可用 LLM 模型通道，以驱动全部 AI
                  资产与自动化验证
                </span>
              </div>
              {canWriteResources && snapshot.defaultProjectId ? (
                <Button
                  variant="vermilion"
                  size="sm"
                  leadingIcon={Zap}
                  onClick={() => setAddModelOpen(true)}
                >
                  立即配置模型
                </Button>
              ) : null}
            </section>
          ) : null}

          <section className={styles.grid4} aria-label="AI Hub 全局指标">
            <div
              className={`${styles.card} ${styles.cardInk} ${styles.metricPad}`}
            >
              <div className={styles.metricTop}>
                <span className={styles.labelWithDot}>
                  <span
                    className={`${styles.dot} ${enabledModels > 0 ? styles.dotInkSuccess : styles.dotInkDanger}`}
                  />
                  可用 LLM 模型
                </span>
                <span
                  className={
                    enabledModels > 0 ? styles.inkBadgeOk : styles.inkBadgeErr
                  }
                >
                  {enabledModels > 0 ? '在线' : '未配置'}
                </span>
              </div>
              <div className={styles.metricVal}>
                {enabledModels}
                <span className={styles.metricDenom}> / {models.length}</span>
              </div>
              <div className={styles.track}>
                <div
                  className={`${styles.fill} ${styles.dotInkSuccess}`}
                  style={{
                    width: `${models.length > 0 ? Math.round((enabledModels / models.length) * 100) : 0}%`,
                  }}
                />
              </div>
            </div>

            <div className={`${styles.card} ${styles.metricPad}`}>
              <div className={styles.metricTop}>
                <span className={styles.labelWithDot}>
                  <span className={`${styles.dot} ${styles.dotBerry}`} />
                  全局 AI 资产
                </span>
                <StatusBadge tone="intelligence">
                  已发布 {publishedAssets}
                </StatusBadge>
              </div>
              <div className={styles.metricVal}>{assets.length}</div>
              <div className={styles.track}>
                <div
                  className={`${styles.fill} ${styles.dotBerry}`}
                  style={{
                    width: `${assets.length > 0 ? Math.round((publishedAssets / assets.length) * 100) : 0}%`,
                  }}
                />
              </div>
            </div>

            <div className={`${styles.card} ${styles.metricPad}`}>
              <div className={styles.metricTop}>
                <span className={styles.labelWithDot}>
                  <span className={`${styles.dot} ${styles.dotCobalt}`} />
                  {range === '7d' ? '近 7 日运行量' : '近 14 日运行量'}
                </span>
                <StatusBadge tone="info">成功 {rangeOkRuns}</StatusBadge>
              </div>
              <div className={styles.metricVal}>{rangeTotalRuns}</div>
              <div className={styles.track}>
                <div
                  className={`${styles.fill} ${styles.dotCobalt}`}
                  style={{ width: rangeTotalRuns > 0 ? '100%' : '0%' }}
                />
              </div>
            </div>

            <div className={`${styles.card} ${styles.metricPad}`}>
              <div className={styles.metricTop}>
                <span className={styles.labelWithDot}>
                  <span className={`${styles.dot} ${styles.dotViridian}`} />
                  全局通过率
                </span>
                <StatusBadge
                  tone={
                    finishedRuns.length === 0
                      ? 'neutral'
                      : globalPassPct >= 90
                        ? 'success'
                        : 'warning'
                  }
                >
                  {finishedRuns.length === 0
                    ? '暂无终态'
                    : `${finishedRuns.length} 次终态`}
                </StatusBadge>
              </div>
              <div className={styles.metricVal}>
                {globalPassRate === '—' ? '—' : `${globalPassRate}%`}
              </div>
              <div className={styles.track}>
                <div
                  className={`${styles.fill} ${styles.dotViridian}`}
                  style={{ width: `${globalPassPct}%` }}
                />
              </div>
            </div>
          </section>

          <section className={styles.gridCharts}>
            <div className={styles.card}>
              <div className={styles.cardHead}>
                <h2 className={styles.cardTitle}>AI 运行与成功率趋势</h2>
                <div className={styles.chartControls}>
                  <div className={styles.chartLegend}>
                    <span className={styles.legendItem}>
                      <span
                        className={`${styles.legendSwatch} ${styles.dotViridian}`}
                      />
                      正常 / 通过
                    </span>
                    <span className={styles.legendItem}>
                      <span
                        className={`${styles.legendSwatch} ${styles.dotVermilion}`}
                      />
                      失败 / 超时
                    </span>
                  </div>
                  <SegmentedControl
                    size="sm"
                    ariaLabel="选择统计周期"
                    options={RANGE_OPTIONS}
                    value={range}
                    onChange={setRange}
                  />
                </div>
              </div>

              <div className={styles.chartWrap}>
                <div className={styles.chartStage}>
                  <div className={styles.yAxis} aria-hidden="true">
                    <span>{ceilMax}</span>
                    <span>{Math.round(ceilMax * 0.75)}</span>
                    <span>{Math.round(ceilMax * 0.5)}</span>
                    <span>{Math.round(ceilMax * 0.25)}</span>
                    <span>0</span>
                  </div>
                  <div className={styles.plotArea}>
                    <div className={styles.plotGrid}>
                      {series.map((bucket) => {
                        const dayTotal = bucket.ok + bucket.fail
                        const totalPct = (dayTotal / ceilMax) * 100
                        const okRatio =
                          dayTotal > 0 ? (bucket.ok / dayTotal) * 100 : 0
                        const failRatio =
                          dayTotal > 0 ? (bucket.fail / dayTotal) * 100 : 0
                        return (
                          <div key={bucket.key} className={styles.barCol}>
                            <div className={styles.barTip}>
                              {bucket.label} · 正常 {bucket.ok} / 失败{' '}
                              {bucket.fail}
                            </div>
                            {dayTotal > 0 ? (
                              <div
                                className={styles.barStack}
                                style={{ height: `${totalPct}%` }}
                              >
                                <div
                                  className={styles.barOk}
                                  style={{ height: `${okRatio}%` }}
                                />
                                <div
                                  className={styles.barFail}
                                  style={{ height: `${failRatio}%` }}
                                />
                              </div>
                            ) : (
                              <div
                                className={`${styles.barStack} ${styles.barEmpty}`}
                              />
                            )}
                          </div>
                        )
                      })}
                    </div>
                    <div className={styles.xAxis}>
                      {series.map((bucket) => (
                        <span key={bucket.key}>{bucket.label}</span>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className={styles.card}>
              <div className={styles.cardHead}>
                <h2 className={styles.cardTitle}>AI 资产分布</h2>
                <span className={styles.codePill}>{assets.length} 项</span>
              </div>
              <div className={styles.donutBody}>
                <div className={styles.donutWrap}>
                  <svg
                    width="176"
                    height="176"
                    viewBox="0 0 176 176"
                    aria-label="AI 资产类型分布"
                  >
                    <circle
                      cx="88"
                      cy="88"
                      r={donutRadius}
                      fill="none"
                      strokeWidth="18"
                      className={styles.donutTrack}
                    />
                    {donutSegments.map((seg) =>
                      seg.length > 0 ? (
                        <circle
                          key={seg.kind}
                          cx="88"
                          cy="88"
                          r={donutRadius}
                          fill="none"
                          strokeWidth="18"
                          className={KIND_ARC[seg.kind]}
                          strokeDasharray={`${Math.max(0, seg.length - 3)} ${donutCircum}`}
                          strokeDashoffset={-seg.offset}
                          transform="rotate(-90 88 88)"
                        />
                      ) : null,
                    )}
                  </svg>
                  <div className={styles.donutCenter}>
                    <span className={styles.donutTotal}>{assets.length}</span>
                    <span className={styles.donutSub}>总资产</span>
                  </div>
                </div>

                <div className={styles.donutLegend}>
                  {donutKinds.map((kind) => (
                    <button
                      key={kind}
                      type="button"
                      className={[
                        styles.donutRow,
                        assetFilter === kind ? styles.donutRowActive : '',
                      ]
                        .filter(Boolean)
                        .join(' ')}
                      onClick={() =>
                        setAssetFilter((prev) => (prev === kind ? 'all' : kind))
                      }
                    >
                      <span className={styles.labelWithDot}>
                        <span className={`${styles.dot} ${KIND_DOT[kind]}`} />
                        {ASSET_KIND_LABELS[kind]}
                      </span>
                      <span className={styles.mono}>{assetCounts[kind]}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </section>

          <section className={styles.gridTables}>
            <div className={styles.card}>
              <div className={styles.cardHead}>
                <div className={styles.cardHeadLeft}>
                  <h2 className={styles.cardTitle}>全局 AI 资产台账</h2>
                  <SegmentedControl
                    size="sm"
                    ariaLabel="按资产类型筛选"
                    options={ASSET_FILTER_OPTIONS}
                    value={assetFilter}
                    onChange={setAssetFilter}
                  />
                </div>
                <span className={styles.codePill}>
                  {filteredAssets.length} / {assets.length}
                </span>
              </div>

              {filteredAssets.length === 0 ? (
                <div className={styles.pad}>
                  <EmptyState title="暂无 AI 资产" size="compact" />
                </div>
              ) : (
                <div className={styles.tableWrap}>
                  <table className={styles.table}>
                    <thead>
                      <tr>
                        <th>资产</th>
                        <th>类型</th>
                        <th>状态</th>
                        <th>模型</th>
                        <th>更新时间</th>
                        <th>操作</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredAssets.map((asset) => {
                        const kind = normalizeAssetKind(asset.type)
                        const published =
                          asset.status.toLowerCase() === 'published'
                        return (
                          <tr
                            key={asset.id}
                            onClick={() => setSelectedAsset(asset)}
                          >
                            <td>
                              <span
                                className={`${styles.spine} ${KIND_DOT[kind]}`}
                                aria-hidden="true"
                              />
                              <div className={styles.cellTitle}>
                                {asset.name}
                              </div>
                              <div className={styles.cellSub}>
                                {asset.business_number}
                              </div>
                            </td>
                            <td>
                              <StatusBadge tone={KIND_TONE[kind]} dot>
                                {ASSET_KIND_LABELS[kind]}
                              </StatusBadge>
                            </td>
                            <td>
                              <StatusBadge
                                tone={published ? 'success' : 'warning'}
                                dot
                              >
                                {published ? '已发布' : '草稿'}
                              </StatusBadge>
                            </td>
                            <td className={styles.mono}>
                              {readAssetModel(asset)}
                            </td>
                            <td className={styles.mono}>
                              {formatShortTimestamp(asset.updated_at)}
                            </td>
                            <td onClick={(event) => event.stopPropagation()}>
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => setSelectedAsset(asset)}
                              >
                                详情
                              </Button>
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className={styles.sideStack}>
              <div className={styles.card}>
                <div className={styles.cardHead}>
                  <h2 className={styles.cardTitle}>LLM 模型通道</h2>
                  <span className={styles.codePill}>
                    {enabledModels} / {models.length}
                  </span>
                </div>
                {models.length === 0 ? (
                  <div className={styles.pad}>
                    <EmptyState title="暂无模型通道" size="compact" />
                  </div>
                ) : (
                  models.map((resource) => (
                    <div key={resource.id} className={styles.listRow}>
                      <span
                        className={`${styles.spine} ${resource.enabled ? styles.dotViridian : styles.dotMarigold}`}
                        aria-hidden="true"
                      />
                      <div>
                        <div className={styles.cellTitle}>
                          {readResourceModelName(resource)}
                        </div>
                        <div className={styles.cellSub}>
                          {readResourceProvider(resource)}
                          {modelLatency[resource.id]
                            ? ` · ${modelLatency[resource.id]}`
                            : ''}
                        </div>
                      </div>
                      <Button
                        variant="secondary"
                        size="sm"
                        loading={testingModelId === resource.id}
                        onClick={() => void handleTestModel(resource)}
                      >
                        测试
                      </Button>
                    </div>
                  ))
                )}
              </div>

              <div className={styles.card}>
                <div className={styles.cardHead}>
                  <h2 className={styles.cardTitle}>最近运行记录</h2>
                  <span className={styles.codePill}>{runs.length} 条</span>
                </div>
                {runs.length === 0 ? (
                  <div className={styles.pad}>
                    <EmptyState title="暂无运行记录" size="compact" />
                  </div>
                ) : (
                  runs.slice(0, 6).map((run) => (
                    <button
                      key={run.id}
                      type="button"
                      className={`${styles.listRow} ${styles.listRowClickable}`}
                      onClick={() => setSelectedRun(run)}
                    >
                      <div>
                        <div className={styles.cellTitle}>
                          {run.business_number}
                        </div>
                        <div className={styles.cellSub}>
                          {run.provider} · {readRunDuration(run)} ·{' '}
                          {formatShortTimestamp(run.created_at)}
                        </div>
                      </div>
                      <StatusBadge tone={runStatusTone(run.status)} dot>
                        {runStatusLabel(run.status)}
                      </StatusBadge>
                    </button>
                  ))
                )}
              </div>
            </div>
          </section>
        </>
      )}

      <Drawer
        open={Boolean(selectedAsset)}
        title={selectedAsset?.name ?? ''}
        subtitle={
          selectedAsset
            ? `${selectedAsset.business_number} · ${ASSET_KIND_LABELS[normalizeAssetKind(selectedAsset.type)]}`
            : undefined
        }
        onClose={() => setSelectedAsset(null)}
        footer={
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setSelectedAsset(null)}
          >
            关闭
          </Button>
        }
      >
        {selectedAsset ? (
          <>
            <div className={styles.kvGrid}>
              <div className={styles.kvBox}>
                <div className={styles.kvKey}>状态</div>
                <div className={styles.kvVal}>
                  {selectedAsset.status === 'published' ? '已发布' : '草稿'}
                </div>
              </div>
              <div className={styles.kvBox}>
                <div className={styles.kvKey}>更新时间</div>
                <div className={styles.kvVal}>
                  {formatShortTimestamp(selectedAsset.updated_at)}
                </div>
              </div>
            </div>
            {selectedAsset.description ? (
              <div className={styles.kvBox}>
                <div className={styles.kvKey}>说明</div>
                <div className={styles.kvVal}>{selectedAsset.description}</div>
              </div>
            ) : null}
            <div>
              <div className={styles.kvKey} style={{ marginBottom: 8 }}>
                资产配置
              </div>
              <pre className={styles.codeBlock}>
                {JSON.stringify(selectedAsset.config, null, 2)}
              </pre>
            </div>
          </>
        ) : null}
      </Drawer>

      <Drawer
        open={Boolean(selectedRun)}
        title={selectedRun?.business_number ?? ''}
        subtitle={
          selectedRun
            ? `${selectedRun.provider} · v${selectedRun.capability_version}`
            : undefined
        }
        badge={
          selectedRun ? (
            <StatusBadge tone={runStatusTone(selectedRun.status)} dot>
              {runStatusLabel(selectedRun.status)}
            </StatusBadge>
          ) : null
        }
        onClose={() => setSelectedRun(null)}
        footer={
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setSelectedRun(null)}
          >
            关闭
          </Button>
        }
      >
        {selectedRun ? (
          <>
            <div className={styles.kvGrid}>
              <div className={styles.kvBox}>
                <div className={styles.kvKey}>耗时</div>
                <div className={styles.kvVal}>
                  {readRunDuration(selectedRun)}
                </div>
              </div>
              <div className={styles.kvBox}>
                <div className={styles.kvKey}>错误码</div>
                <div className={styles.kvVal}>
                  {selectedRun.error_code ?? '—'}
                </div>
              </div>
            </div>
            <div>
              <div className={styles.kvKey} style={{ marginBottom: 8 }}>
                输出与使用量
              </div>
              <pre className={styles.codeBlock}>
                {JSON.stringify(
                  {
                    output: selectedRun.output,
                    usage: selectedRun.usage,
                    error_message: selectedRun.error_message,
                  },
                  null,
                  2,
                )}
              </pre>
            </div>
          </>
        ) : null}
      </Drawer>

      <Drawer
        open={addModelOpen}
        title="接入 LLM 模型通道"
        onClose={() => setAddModelOpen(false)}
      >
        {snapshot.defaultProjectId ? (
          <QuickModelForm
            projectId={snapshot.defaultProjectId}
            onCancel={() => setAddModelOpen(false)}
            onCreated={() => {
              setAddModelOpen(false)
              reload()
            }}
          />
        ) : null}
      </Drawer>
    </div>
  )
}
