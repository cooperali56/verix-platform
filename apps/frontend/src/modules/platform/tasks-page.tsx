import { RefreshCw, RotateCcw, X, XCircle } from 'lucide-react'
import { useState } from 'react'

import {
  Button,
  ConfirmDialog,
  DataTable,
  DataToolbar,
  Drawer,
  EmptyState,
  FormField,
  ErrorState,
  PageSection,
  Pagination,
  RowActionMenu,
  Skeleton,
  StatusBadge,
  Surface,
  useToast,
  type DataColumn,
  type RowAction,
} from '@/design-system'
import { hasPermission, useAuth } from '@/modules/auth'
import { isApiError } from '@/shared/api'
import { useApiResource } from '@/shared/hooks/use-api-resource'

import {
  TASK_STATUS_LABELS,
  cancelTask,
  retryTask,
  taskCatalog,
  taskDetails,
  taskLabel,
  taskList,
  submitTask,
  type TaskDetails,
  type TaskStatus,
  type TaskSummary,
} from './api'
import styles from './platform-settings.module.css'

const PAGE_SIZE = 20
const ACTIVE: ReadonlySet<TaskStatus> = new Set([
  'queued',
  'running',
  'cancel_requested',
])
const RETRYABLE: ReadonlySet<TaskStatus> = new Set([
  'failed',
  'cancelled',
  'timed_out',
])
const TONES: Record<
  TaskStatus,
  'success' | 'failure' | 'warning' | 'running' | 'neutral'
> = {
  queued: 'neutral',
  running: 'running',
  cancel_requested: 'warning',
  succeeded: 'success',
  failed: 'failure',
  cancelled: 'neutral',
  timed_out: 'failure',
}

type ConfirmState = {
  id: string
  action: 'cancel' | 'retry'
  label: string
} | null

export function TasksPage() {
  const { state } = useAuth()
  const { toast } = useToast()
  const user = state.status === 'authenticated' ? state.user : null
  const canCancel = hasPermission(user, 'task:cancel')
  const canRetry = hasPermission(user, 'task:retry')
  const canSubmit = hasPermission(user, 'task:submit')
  const [status, setStatus] = useState<TaskStatus | ''>('')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(PAGE_SIZE)
  const [detail, setDetail] = useState<TaskSummary | null>(null)
  const [confirm, setConfirm] = useState<ConfirmState>(null)
  const [loading, setLoading] = useState(false)
  const [submitOpen, setSubmitOpen] = useState(false)
  const catalog = useApiResource('task-catalog', taskCatalog, canSubmit)

  const tasks = useApiResource(
    `platform-tasks:${status}:${page}:${pageSize}`,
    (signal) =>
      taskList(
        {
          status: status || undefined,
          limit: pageSize,
          offset: (page - 1) * pageSize,
        },
        signal,
      ),
  )
  const rows = tasks.status === 'success' ? tasks.data.items : []
  const total = tasks.status === 'success' ? tasks.data.total : 0

  async function handleConfirm() {
    if (!confirm || loading) return
    setLoading(true)
    try {
      if (confirm.action === 'cancel') await cancelTask(confirm.id)
      else await retryTask(confirm.id)
      setConfirm(null)
      tasks.reload()
      toast({
        tone: 'success',
        title:
          confirm.action === 'cancel' ? '已请求取消任务' : '已重新排队任务',
      })
    } catch (caught) {
      toast({
        tone: 'danger',
        title: '操作失败',
        description: isApiError(caught) ? caught.message : '请稍后重试。',
      })
    } finally {
      setLoading(false)
    }
  }

  function actions(row: TaskSummary): RowAction[] {
    const result: RowAction[] = [
      { id: 'detail', label: '查看详情', onSelect: () => setDetail(row) },
    ]
    if (canCancel && ACTIVE.has(row.status)) {
      result.push({
        id: 'cancel',
        label: '取消任务',
        tone: 'danger',
        onSelect: () =>
          setConfirm({
            id: row.id,
            action: 'cancel',
            label: taskLabel(row.kind),
          }),
      })
    }
    if (canRetry && RETRYABLE.has(row.status)) {
      result.push({
        id: 'retry',
        label: '重试任务',
        onSelect: () =>
          setConfirm({
            id: row.id,
            action: 'retry',
            label: taskLabel(row.kind),
          }),
      })
    }
    return result
  }

  const columns: DataColumn<TaskSummary>[] = [
    {
      id: 'kind',
      header: '平台任务',
      width: '27%',
      cell: (row) => <strong>{taskLabel(row.kind)}</strong>,
    },
    {
      id: 'number',
      header: '编号',
      width: '132px',
      cell: (row) => <span className={styles.mono}>{row.business_number}</span>,
    },
    {
      id: 'status',
      header: '状态',
      width: '100px',
      cell: (row) => (
        <StatusBadge tone={TONES[row.status]}>
          {TASK_STATUS_LABELS[row.status]}
        </StatusBadge>
      ),
    },
    {
      id: 'progress',
      header: '进度',
      width: '86px',
      cell: (row) => `${row.progress}%`,
    },
    {
      id: 'updated',
      header: '最近更新',
      width: '142px',
      cell: (row) => (
        <span className={styles.mono}>{formatTime(row.updated_at)}</span>
      ),
    },
    {
      id: 'actions',
      header: '操作',
      width: '52px',
      cell: (row) => (
        <RowActionMenu
          label={`${taskLabel(row.kind)} 操作`}
          actions={actions(row)}
        />
      ),
    },
  ]

  return (
    <>
      <div className={styles.dataLayout}>
        <Surface className={styles.panel}>
          <PageSection title="维护任务">
            <DataToolbar
              actions={
                <>
                  {canSubmit ? (
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => setSubmitOpen(true)}
                    >
                      提交任务
                    </Button>
                  ) : null}
                  <Button
                    variant="ghost"
                    size="sm"
                    leadingIcon={RefreshCw}
                    onClick={() => tasks.reload()}
                  >
                    刷新
                  </Button>
                </>
              }
            >
              <select
                className={`${styles.select} ${styles.selectCompact}`}
                aria-label="任务状态"
                value={status}
                onChange={(event) => {
                  setStatus(event.target.value as TaskStatus | '')
                  setPage(1)
                }}
              >
                <option value="">全部状态</option>
                {Object.entries(TASK_STATUS_LABELS).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </DataToolbar>
            {tasks.status === 'error' ? (
              isApiError(tasks.error) && tasks.error.status === 403 ? (
                <EmptyState
                  size="compact"
                  title="无权限查看任务"
                  description="当前账号缺少 task:read 权限。"
                />
              ) : (
                <ErrorState
                  title="任务列表加载失败"
                  description={tasks.error.message}
                  onRetry={tasks.reload}
                />
              )
            ) : (
              <>
                <DataTable
                  columns={columns}
                  rows={rows}
                  rowKey={(row) => row.id}
                  selectedKey={detail?.id}
                  onRowSelect={setDetail}
                  caption="平台后台任务列表"
                  loading={tasks.status === 'loading'}
                  emptyTitle="暂无平台任务"
                  emptyDescription="当前没有可展示的维护任务。"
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
        <aside className={styles.inspectorPanel} aria-label="任务详情">
          <div className={styles.inspectorHead}>
            <h2>任务详情</h2>
            {detail ? (
              <button
                type="button"
                className={styles.inspectorClose}
                onClick={() => setDetail(null)}
                aria-label="关闭详情"
              >
                <X size={16} aria-hidden="true" />
              </button>
            ) : null}
          </div>
          <div className={styles.inspectorBody}>
            {detail ? (
              <TaskDetailPanel
                id={detail.id}
                canCancel={canCancel}
                canRetry={canRetry}
                onAction={(action) =>
                  setConfirm({
                    id: detail.id,
                    action,
                    label: taskLabel(detail.kind),
                  })
                }
              />
            ) : (
              <p className={styles.inspectorEmpty}>选择一条任务查看详情。</p>
            )}
          </div>
        </aside>
      </div>
      {submitOpen ? (
        <Drawer
          open
          onClose={() => setSubmitOpen(false)}
          title="提交平台任务"
          description="任务将由后端队列执行并写入审计。"
          footer={
            <>
              <Button
                variant="secondary"
                onClick={() => setSubmitOpen(false)}
                disabled={loading}
              >
                取消
              </Button>
              <Button type="submit" form="submit-task-form" loading={loading}>
                提交任务
              </Button>
            </>
          }
        >
          <SubmitTaskForm
            catalog={catalog}
            loading={loading}
            onSubmit={async (kind) => {
              if (loading) return
              setLoading(true)
              try {
                await submitTask(kind)
                setSubmitOpen(false)
                tasks.reload()
                toast({ tone: 'success', title: '任务已提交' })
              } catch (caught) {
                toast({
                  tone: 'danger',
                  title: '任务提交失败',
                  description: isApiError(caught)
                    ? caught.message
                    : '请稍后重试。',
                })
              } finally {
                setLoading(false)
              }
            }}
          />
        </Drawer>
      ) : null}
      <ConfirmDialog
        open={Boolean(confirm)}
        title={confirm?.action === 'cancel' ? '取消平台任务' : '重试平台任务'}
        description={
          confirm
            ? `${confirm.label}：此操作会影响后台任务状态并写入审计。`
            : ''
        }
        confirmLabel={confirm?.action === 'cancel' ? '取消任务' : '重试'}
        tone={confirm?.action === 'cancel' ? 'danger' : 'default'}
        loading={loading}
        onClose={() => {
          if (!loading) setConfirm(null)
        }}
        onConfirm={handleConfirm}
      />
    </>
  )
}

function SubmitTaskForm({
  catalog,
  loading,
  onSubmit,
}: {
  catalog: ReturnType<typeof useApiResource<import('./api').TaskType[]>>
  loading: boolean
  onSubmit: (kind: string) => void
}) {
  const [kind, setKind] = useState('')
  const items = catalog.status === 'success' ? catalog.data : []
  const selected = kind || items[0]?.kind || ''
  return (
    <form
      id="submit-task-form"
      className={styles.form}
      onSubmit={(event) => {
        event.preventDefault()
        if (selected && !loading) onSubmit(selected)
      }}
    >
      {catalog.status === 'loading' ? <Skeleton lines={3} /> : null}
      {catalog.status === 'error' ? (
        <ErrorState
          title="任务目录加载失败"
          description={catalog.error.message}
          onRetry={catalog.reload}
        />
      ) : null}
      {catalog.status === 'success' && items.length === 0 ? (
        <p className={styles.muted}>当前没有可提交的平台任务。</p>
      ) : null}
      {items.length > 0 ? (
        <FormField id="submit-task-kind" label="平台任务">
          <select
            id="submit-task-kind"
            className={styles.select}
            value={selected}
            onChange={(event) => setKind(event.target.value)}
            disabled={loading}
          >
            {items.map((item) => (
              <option key={item.kind} value={item.kind}>
                {taskLabel(item.kind)}
              </option>
            ))}
          </select>
        </FormField>
      ) : null}
    </form>
  )
}

function TaskDetailPanel({
  id,
  canCancel,
  canRetry,
  onAction,
}: {
  id: string
  canCancel: boolean
  canRetry: boolean
  onAction: (action: 'cancel' | 'retry') => void
}) {
  const task = useApiResource(`platform-task:${id}`, (signal) =>
    taskDetails(id, signal),
  )
  if (task.status === 'loading') return <Skeleton lines={6} />
  if (task.status === 'error')
    return (
      <ErrorState
        title="任务详情加载失败"
        description={task.error.message}
        onRetry={task.reload}
      />
    )
  const data: TaskDetails | undefined = task.data
  if (!data)
    return (
      <ErrorState title="任务详情不可用" description="服务未返回任务详情。" />
    )
  return (
    <div className={styles.detail}>
      <dl>
        <div>
          <dt>任务</dt>
          <dd>{taskLabel(data.kind)}</dd>
        </div>
        <div>
          <dt>编号</dt>
          <dd className={styles.mono}>{data.business_number}</dd>
        </div>
        <div>
          <dt>状态</dt>
          <dd>
            <StatusBadge tone={TONES[data.status]}>
              {TASK_STATUS_LABELS[data.status]}
            </StatusBadge>
          </dd>
        </div>
        <div>
          <dt>进度</dt>
          <dd>{data.progress}%</dd>
        </div>
        <div>
          <dt>创建</dt>
          <dd>{formatTime(data.created_at)}</dd>
        </div>
        <div>
          <dt>更新</dt>
          <dd>{formatTime(data.updated_at)}</dd>
        </div>
        <div>
          <dt>错误码</dt>
          <dd className={styles.mono}>{data.error_code ?? '—'}</dd>
        </div>
        <div>
          <dt>结果</dt>
          <dd>
            <pre className={styles.auditJson}>
              {JSON.stringify(data.result, null, 2)}
            </pre>
          </dd>
        </div>
      </dl>
      <div>
        <h3>尝试记录</h3>
        {data.attempts.length === 0 ? (
          <p className={styles.muted}>暂无尝试记录</p>
        ) : (
          <div className={styles.stack}>
            {data.attempts.map((attempt) => (
              <div className={styles.scheduleRow} key={attempt.number}>
                <div>
                  <strong>第 {attempt.number} 次</strong>
                  <span className={styles.muted}>
                    {formatTime(attempt.started_at)}
                  </span>
                </div>
                <StatusBadge tone={TONES[attempt.status]}>
                  {TASK_STATUS_LABELS[attempt.status]}
                </StatusBadge>
              </div>
            ))}
          </div>
        )}
      </div>
      {ACTIVE.has(data.status) && canCancel ? (
        <Button
          variant="danger"
          leadingIcon={XCircle}
          onClick={() => onAction('cancel')}
        >
          取消任务
        </Button>
      ) : RETRYABLE.has(data.status) && canRetry ? (
        <Button leadingIcon={RotateCcw} onClick={() => onAction('retry')}>
          重试任务
        </Button>
      ) : null}
    </div>
  )
}

function formatTime(value: string): string {
  return new Intl.DateTimeFormat('zh-CN', {
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(value))
}
