import { Download, Eye } from 'lucide-react'
import { useState } from 'react'

import {
  Button,
  DataTable,
  DataToolbar,
  Drawer,
  EmptyState,
  ErrorState,
  PageSection,
  Pagination,
  Skeleton,
  StatusBadge,
  Surface,
  useToast,
  type DataColumn,
} from '@/design-system'
import { hasPermission, useAuth } from '@/modules/auth'
import { isApiError } from '@/shared/api'
import { useApiResource } from '@/shared/hooks/use-api-resource'

import {
  auditCatalog,
  auditEvents,
  exportAudit,
  type AuditCategory,
  type AuditOutcome,
  type AuditQuery,
  type EventDetails,
} from './api'
import styles from './platform-settings.module.css'

const PAGE_SIZE = 20
const CATEGORY_LABELS: Record<AuditCategory, string> = {
  operation: '操作',
  login: '登录',
  security: '安全',
}
const OUTCOME_LABELS: Record<AuditOutcome, string> = {
  success: '成功',
  failure: '失败',
  denied: '拒绝',
}
const OUTCOME_TONES = {
  success: 'success',
  failure: 'failure',
  denied: 'warning',
} as const

export function AuditPage() {
  const { state } = useAuth()
  const { toast } = useToast()
  const user = state.status === 'authenticated' ? state.user : null
  const canExport = hasPermission(user, 'audit:export')
  const [category, setCategory] = useState<AuditCategory | ''>('')
  const [outcome, setOutcome] = useState<AuditOutcome | ''>('')
  const [module, setModule] = useState('')
  const [action, setAction] = useState('')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(PAGE_SIZE)
  const [detail, setDetail] = useState<EventDetails | null>(null)
  const [exporting, setExporting] = useState(false)

  const catalog = useApiResource('audit-catalog', auditCatalog)
  const query: AuditQuery = {
    category: category || undefined,
    outcome: outcome || undefined,
    module: module.trim() || undefined,
    action: action.trim() || undefined,
    limit: pageSize,
    offset: (page - 1) * pageSize,
  }
  const events = useApiResource(
    `audit-events:${category}:${outcome}:${module}:${action}:${page}:${pageSize}`,
    (signal) => auditEvents(query, signal),
  )
  const rows = events.status === 'success' ? events.data.items : []
  const total = events.status === 'success' ? events.data.total : 0
  const modules =
    catalog.status === 'success'
      ? [...new Set(catalog.data.map((item) => item.module))]
      : []

  function updateFilter(callback: () => void) {
    callback()
    setPage(1)
  }

  async function download() {
    if (exporting) return
    setExporting(true)
    try {
      const body = await exportAudit(query)
      const blob = new Blob([body], { type: 'application/x-ndjson' })
      const url = URL.createObjectURL(blob)
      const anchor = document.createElement('a')
      anchor.href = url
      anchor.download = 'verix-audit.ndjson'
      anchor.click()
      URL.revokeObjectURL(url)
      toast({ tone: 'success', title: '审计导出已开始下载' })
    } catch (caught) {
      toast({
        tone: 'danger',
        title: '导出失败',
        description: isApiError(caught) ? caught.message : '请稍后重试。',
      })
    } finally {
      setExporting(false)
    }
  }

  const columns: DataColumn<EventDetails>[] = [
    {
      id: 'time',
      header: '时间',
      width: '132px',
      cell: (event) => (
        <span className={styles.mono}>{formatTime(event.occurred_at)}</span>
      ),
    },
    {
      id: 'action',
      header: '动作',
      width: '22%',
      cell: (event) => <span className={styles.mono}>{event.action}</span>,
    },
    {
      id: 'module',
      header: '模块',
      width: '110px',
      cell: (event) => event.module,
    },
    {
      id: 'category',
      header: '分类',
      width: '86px',
      cell: (event) => (
        <StatusBadge
          tone={event.category === 'security' ? 'intelligence' : 'neutral'}
          withDot={false}
        >
          {CATEGORY_LABELS[event.category]}
        </StatusBadge>
      ),
    },
    {
      id: 'outcome',
      header: '结果',
      width: '86px',
      cell: (event) => (
        <StatusBadge tone={OUTCOME_TONES[event.outcome]}>
          {OUTCOME_LABELS[event.outcome]}
        </StatusBadge>
      ),
    },
    {
      id: 'actor',
      header: '操作者',
      width: '18%',
      cell: (event) => (
        <span className={styles.mono}>{event.actor_id ?? '系统'}</span>
      ),
    },
    {
      id: 'detail',
      header: '操作',
      width: '70px',
      cell: (event) => (
        <Button
          variant="ghost"
          size="sm"
          leadingIcon={Eye}
          onClick={() => setDetail(event)}
        >
          详情
        </Button>
      ),
    },
  ]

  return (
    <div className={styles.stack}>
      <Surface className={styles.panel}>
        <PageSection
          title="审计日志"
          description="查询平台操作、登录与安全事件；只读数据，敏感字段由后端控制。"
        >
          <DataToolbar
            actions={
              canExport ? (
                <Button
                  variant="ghost"
                  size="sm"
                  leadingIcon={Download}
                  onClick={download}
                  loading={exporting}
                >
                  导出 NDJSON
                </Button>
              ) : undefined
            }
          >
            <select
              className={styles.select}
              aria-label="审计分类"
              value={category}
              onChange={(event) =>
                updateFilter(() =>
                  setCategory(event.target.value as AuditCategory | ''),
                )
              }
            >
              <option value="">全部分类</option>
              {Object.entries(CATEGORY_LABELS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
            <select
              className={styles.select}
              aria-label="审计结果"
              value={outcome}
              onChange={(event) =>
                updateFilter(() =>
                  setOutcome(event.target.value as AuditOutcome | ''),
                )
              }
            >
              <option value="">全部结果</option>
              {Object.entries(OUTCOME_LABELS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
            <select
              className={styles.select}
              aria-label="审计模块"
              value={module}
              onChange={(event) =>
                updateFilter(() => setModule(event.target.value))
              }
            >
              <option value="">全部模块</option>
              {modules.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
            <input
              className={styles.select}
              aria-label="审计动作"
              placeholder="按动作筛选"
              value={action}
              onChange={(event) =>
                updateFilter(() => setAction(event.target.value))
              }
            />
            <Button variant="ghost" size="sm" onClick={() => events.reload()}>
              刷新
            </Button>
          </DataToolbar>

          {events.status === 'error' ? (
            isApiError(events.error) && events.error.status === 403 ? (
              <EmptyState
                size="compact"
                title="无权限查看审计"
                description="当前账号缺少 audit:read 权限。"
              />
            ) : (
              <ErrorState
                title="审计日志加载失败"
                description={events.error.message}
                onRetry={events.reload}
              />
            )
          ) : (
            <>
              <DataTable
                columns={columns}
                rows={rows}
                rowKey={(event) => event.id}
                caption="审计事件列表"
                loading={events.status === 'loading'}
                emptyTitle="没有匹配的审计事件"
                emptyDescription="调整筛选条件后重试。"
              />
              <Pagination
                page={page}
                pageSize={pageSize}
                total={total}
                onPageChange={setPage}
                onPageSizeChange={(next) => {
                  setPageSize(next)
                  setPage(1)
                }}
              />
            </>
          )}
        </PageSection>
      </Surface>
      {detail ? (
        <AuditDetail event={detail} onClose={() => setDetail(null)} />
      ) : null}
    </div>
  )
}

function AuditDetail({
  event,
  onClose,
}: {
  event: EventDetails
  onClose: () => void
}) {
  return (
    <Drawer
      open
      onClose={onClose}
      title="审计事件详情"
      description={event.action}
      size="lg"
    >
      {event ? (
        <div className={styles.detail}>
          <dl>
            <div>
              <dt>事件 ID</dt>
              <dd className={styles.mono}>{event.id}</dd>
            </div>
            <div>
              <dt>时间</dt>
              <dd>{formatTime(event.occurred_at)}</dd>
            </div>
            <div>
              <dt>分类 / 结果</dt>
              <dd>
                {CATEGORY_LABELS[event.category]} /{' '}
                {OUTCOME_LABELS[event.outcome]}
              </dd>
            </div>
            <div>
              <dt>模块</dt>
              <dd>{event.module}</dd>
            </div>
            <div>
              <dt>操作者</dt>
              <dd className={styles.mono}>{event.actor_id ?? '系统'}</dd>
            </div>
            <div>
              <dt>资源</dt>
              <dd>
                {event.resource} / {event.resource_id ?? '—'}
              </dd>
            </div>
            <div>
              <dt>请求 ID</dt>
              <dd className={styles.mono}>{event.request_id}</dd>
            </div>
            <div>
              <dt>状态码</dt>
              <dd>{event.status_code ?? '—'}</dd>
            </div>
          </dl>
          <div>
            <h3>变更前</h3>
            <pre className={styles.auditJson}>
              {JSON.stringify(event.before, null, 2)}
            </pre>
          </div>
          <div>
            <h3>变更后</h3>
            <pre className={styles.auditJson}>
              {JSON.stringify(event.after, null, 2)}
            </pre>
          </div>
        </div>
      ) : (
        <Skeleton lines={6} />
      )}
    </Drawer>
  )
}

function formatTime(value: string): string {
  return new Intl.DateTimeFormat('zh-CN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).format(new Date(value))
}
