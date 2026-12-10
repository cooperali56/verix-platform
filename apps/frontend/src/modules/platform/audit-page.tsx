import { useCallback, useEffect, useMemo, useState } from 'react'
import { Download } from 'lucide-react'

import {
  Button,
  Drawer,
  EmptyState,
  ErrorState,
  SegmentedControl,
  Skeleton,
  StatusBadge,
  useToast,
} from '@/design-system'
import { hasPermission, useAuth } from '@/modules/auth'
import { auditActionLabel } from '@/modules/home/activity-labels'
import { isApiError, userMessage } from '@/shared/api/errors'
import { useDocumentTitle } from '@/shared/lib/use-document-title'

import {
  AUDIT_CATEGORY_LABELS,
  AUDIT_OUTCOME_LABELS,
  auditCatalog,
  auditEvent,
  auditEvents,
  exportAudit,
  formatDateTime,
  type AuditCategory,
  type AuditOutcome,
  type EventDetails,
  type EventOption,
} from './api'
import { PlatformWorkspace } from './platform-workspace'
import styles from './platform-workspace.module.css'

type CategoryFilter = 'all' | AuditCategory
type OutcomeFilter = 'all' | AuditOutcome

const PAGE_LIMIT = 20

const CATEGORY_OPTIONS = [
  { value: 'all', label: '全部分类' },
  { value: 'login', label: '登录' },
  { value: 'operation', label: '操作' },
  { value: 'security', label: '安全' },
] as const

const OUTCOME_OPTIONS = [
  { value: 'all', label: '全部结果' },
  { value: 'success', label: '成功' },
  { value: 'denied', label: '拒绝' },
  { value: 'failure', label: '失败' },
] as const

const CATEGORY_SPINE: Record<AuditCategory, string> = {
  login: styles.dotCobalt ?? '',
  operation: styles.dotViridian ?? '',
  security: styles.dotVermilion ?? '',
}

const OUTCOME_TONE: Record<AuditOutcome, 'success' | 'failure' | 'warning'> = {
  success: 'success',
  failure: 'failure',
  denied: 'warning',
}

export function AuditPage() {
  useDocumentTitle('审计日志 · VERIX')
  const { state } = useAuth()
  const { toast } = useToast()
  const authUser = state.status === 'authenticated' ? state.user : null
  const canExport = hasPermission(authUser, 'audit:export')

  const [category, setCategory] = useState<CategoryFilter>('all')
  const [outcome, setOutcome] = useState<OutcomeFilter>('all')
  const [moduleFilter, setModuleFilter] = useState('')
  const [offset, setOffset] = useState(0)
  const [tick, setTick] = useState(0)

  const [catalog, setCatalog] = useState<EventOption[]>([])
  const [items, setItems] = useState<EventDetails[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [exporting, setExporting] = useState(false)
  const [error, setError] = useState<{
    message: string
    requestId?: string
  } | null>(null)

  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [detail, setDetail] = useState<EventDetails | null>(null)

  const reload = useCallback(() => {
    setTick((current) => current + 1)
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    auditCatalog(controller.signal)
      .then((list) => setCatalog(list))
      .catch(() => undefined)
    return () => controller.abort()
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    auditEvents(
      {
        category: category === 'all' ? undefined : category,
        outcome: outcome === 'all' ? undefined : outcome,
        module: moduleFilter || undefined,
        limit: PAGE_LIMIT,
        offset,
      },
      controller.signal,
    )
      .then((page) => {
        setItems(page.items)
        setTotal(page.total)
        setError(null)
        setLoading(false)
      })
      .catch((caught: unknown) => {
        if (controller.signal.aborted) return
        setError({
          message: userMessage(caught, '无法加载审计日志。'),
          requestId: isApiError(caught) ? caught.requestId : undefined,
        })
        setLoading(false)
      })
    return () => controller.abort()
  }, [category, moduleFilter, offset, outcome, tick])

  useEffect(() => {
    if (!selectedId) return
    const controller = new AbortController()
    auditEvent(selectedId, controller.signal)
      .then((data) => setDetail(data))
      .catch(() => undefined)
    return () => controller.abort()
  }, [selectedId])

  const modules = useMemo(
    () => Array.from(new Set(catalog.map((item) => item.module))).sort(),
    [catalog],
  )

  const activeEvent = useMemo(() => {
    if (!selectedId) return null
    return (
      (detail?.id === selectedId ? detail : null) ??
      items.find((item) => item.id === selectedId) ??
      null
    )
  }, [detail, items, selectedId])

  async function handleExport() {
    setExporting(true)
    try {
      const csv = await exportAudit({
        category: category === 'all' ? undefined : category,
        outcome: outcome === 'all' ? undefined : outcome,
        module: moduleFilter || undefined,
        limit: 1000,
        offset: 0,
      })
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
      const url = URL.createObjectURL(blob)
      const anchor = document.createElement('a')
      anchor.href = url
      anchor.download = `verix-audit-${new Date().toISOString().slice(0, 10)}.csv`
      anchor.click()
      URL.revokeObjectURL(url)
      toast('已导出审计日志 CSV', 'success')
    } catch (caught) {
      toast(userMessage(caught, '导出审计日志失败。'), 'error')
    } finally {
      setExporting(false)
    }
  }

  return (
    <PlatformWorkspace
      actions={
        canExport ? (
          <Button
            variant="secondary"
            leadingIcon={Download}
            loading={exporting}
            onClick={() => void handleExport()}
          >
            导出 CSV
          </Button>
        ) : null
      }
    >
      <section className={styles.card}>
        <div className={styles.toolbar}>
          <div className={styles.toolbarLeft}>
            <SegmentedControl
              size="sm"
              ariaLabel="按审计分类筛选"
              options={CATEGORY_OPTIONS}
              value={category}
              onChange={(next) => {
                setCategory(next)
                setOffset(0)
              }}
            />
            <SegmentedControl
              size="sm"
              ariaLabel="按审计结果筛选"
              options={OUTCOME_OPTIONS}
              value={outcome}
              onChange={(next) => {
                setOutcome(next)
                setOffset(0)
              }}
            />
            {modules.length > 0 ? (
              <select
                className={styles.selectPill}
                aria-label="按模块筛选"
                value={moduleFilter}
                onChange={(event) => {
                  setModuleFilter(event.target.value)
                  setOffset(0)
                }}
              >
                <option value="">全部模块</option>
                {modules.map((mod) => (
                  <option key={mod} value={mod}>
                    {mod}
                  </option>
                ))}
              </select>
            ) : null}
          </div>
          <span className={styles.codePill}>共 {total} 条事件</span>
        </div>

        {error ? (
          <div className={styles.pad}>
            <ErrorState
              title={error.message}
              requestId={error.requestId}
              onRetry={() => {
                setLoading(true)
                reload()
              }}
            />
          </div>
        ) : loading ? (
          <div className={styles.pad}>
            <Skeleton lines={6} />
          </div>
        ) : items.length === 0 ? (
          <div className={styles.pad}>
            <EmptyState title="暂无匹配审计事件" />
          </div>
        ) : (
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>事件</th>
                  <th>分类</th>
                  <th>模块</th>
                  <th>目标资源</th>
                  <th>结果</th>
                  <th>发生时间</th>
                </tr>
              </thead>
              <tbody>
                {items.map((event) => (
                  <tr key={event.id} onClick={() => setSelectedId(event.id)}>
                    <td>
                      <span
                        className={`${styles.rowSpine} ${CATEGORY_SPINE[event.category]}`}
                        aria-hidden="true"
                      />
                      <div className={styles.cellTitle}>
                        {auditActionLabel(event.action)}
                      </div>
                      <div className={styles.cellSub}>{event.action}</div>
                    </td>
                    <td>
                      <span className={styles.codePill}>
                        {AUDIT_CATEGORY_LABELS[event.category]}
                      </span>
                    </td>
                    <td className={styles.mono}>{event.module}</td>
                    <td>
                      <div className={styles.cellTitle}>{event.resource}</div>
                      {event.resource_id ? (
                        <div className={styles.cellSub}>
                          {event.resource_id}
                        </div>
                      ) : null}
                    </td>
                    <td>
                      <StatusBadge tone={OUTCOME_TONE[event.outcome]} dot>
                        {AUDIT_OUTCOME_LABELS[event.outcome]}
                      </StatusBadge>
                    </td>
                    <td className={styles.mono}>
                      {formatDateTime(event.occurred_at)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className={styles.tableFooter}>
          <span>
            当前显示 {items.length} / {total}
          </span>
          <div className={styles.pagerBtns}>
            <Button
              variant="secondary"
              size="sm"
              disabled={offset === 0}
              onClick={() =>
                setOffset((prev) => Math.max(0, prev - PAGE_LIMIT))
              }
            >
              上一页
            </Button>
            <Button
              variant="secondary"
              size="sm"
              disabled={offset + PAGE_LIMIT >= total}
              onClick={() => setOffset((prev) => prev + PAGE_LIMIT)}
            >
              下一页
            </Button>
          </div>
        </div>
      </section>

      <Drawer
        open={Boolean(activeEvent)}
        title={activeEvent ? auditActionLabel(activeEvent.action) : ''}
        subtitle={
          activeEvent
            ? `${activeEvent.action} · ${activeEvent.module}`
            : undefined
        }
        badge={
          activeEvent ? (
            <StatusBadge tone={OUTCOME_TONE[activeEvent.outcome]} dot>
              {AUDIT_OUTCOME_LABELS[activeEvent.outcome]}
            </StatusBadge>
          ) : null
        }
        onClose={() => {
          setSelectedId(null)
          setDetail(null)
        }}
        footer={
          activeEvent ? (
            <>
              <span className={styles.mono}>{activeEvent.request_id}</span>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  setSelectedId(null)
                  setDetail(null)
                }}
              >
                关闭
              </Button>
            </>
          ) : null
        }
      >
        {activeEvent ? (
          <>
            <div className={styles.kvGrid}>
              <div className={styles.kvBox}>
                <div className={styles.kvKey}>操作者 ID</div>
                <div className={styles.kvVal}>
                  {activeEvent.actor_id ?? '系统'}
                </div>
              </div>
              <div className={styles.kvBox}>
                <div className={styles.kvKey}>发生时间</div>
                <div className={styles.kvVal}>
                  {formatDateTime(activeEvent.occurred_at)}
                </div>
              </div>
              <div className={styles.kvBox}>
                <div className={styles.kvKey}>来源 IP</div>
                <div className={styles.kvVal}>
                  {activeEvent.source_ip ?? '—'}
                </div>
              </div>
              <div className={styles.kvBox}>
                <div className={styles.kvKey}>HTTP 状态</div>
                <div className={styles.kvVal}>
                  {activeEvent.status_code ?? '—'}
                </div>
              </div>
            </div>

            <div>
              <div className={styles.kvKey} style={{ marginBottom: 8 }}>
                变更快照
              </div>
              <pre className={styles.codeBlock}>
                {JSON.stringify(
                  { before: activeEvent.before, after: activeEvent.after },
                  null,
                  2,
                )}
              </pre>
            </div>
          </>
        ) : null}
      </Drawer>
    </PlatformWorkspace>
  )
}
