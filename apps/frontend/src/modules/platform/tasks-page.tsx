import { useCallback, useEffect, useMemo, useState } from 'react'
import { Play, Plus, RotateCw, XCircle } from 'lucide-react'

import {
  Button,
  Drawer,
  EmptyState,
  ErrorState,
  SegmentedControl,
  Skeleton,
  StatusBadge,
  type StatusTone,
  useToast,
} from '@/design-system'
import { hasPermission, useAuth } from '@/modules/auth'
import { isApiError, userMessage } from '@/shared/api/errors'
import { useDocumentTitle } from '@/shared/lib/use-document-title'

import {
  TASK_STATUS_LABELS,
  cancelTask,
  formatDateTime,
  retryTask,
  submitTask,
  taskCatalog,
  taskDetails,
  taskLabel,
  taskList,
  type TaskDetails,
  type TaskStatus,
  type TaskSummary,
  type TaskType,
} from './api'
import { PlatformWorkspace } from './platform-workspace'
import styles from './platform-workspace.module.css'

type StatusFilter = 'all' | 'running' | 'queued' | 'succeeded' | 'failed'

const PAGE_LIMIT = 20

const STATUS_OPTIONS = [
  { value: 'all', label: '全部' },
  { value: 'running', label: '运行中' },
  { value: 'queued', label: '排队中' },
  { value: 'succeeded', label: '已完成' },
  { value: 'failed', label: '失败' },
] as const

const STATUS_TONE: Record<TaskStatus, StatusTone> = {
  queued: 'info',
  running: 'running',
  cancel_requested: 'warning',
  succeeded: 'success',
  failed: 'failure',
  cancelled: 'neutral',
  timed_out: 'warning',
}

export function TasksPage() {
  useDocumentTitle('后台任务 · VERIX')
  const { state } = useAuth()
  const { toast } = useToast()
  const authUser = state.status === 'authenticated' ? state.user : null
  const canSubmit = hasPermission(authUser, 'task:submit')
  const canCancel = hasPermission(authUser, 'task:cancel')
  const canRetry = hasPermission(authUser, 'task:retry')

  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all')
  const [offset, setOffset] = useState(0)
  const [tick, setTick] = useState(0)

  const [tasks, setTasks] = useState<TaskSummary[]>([])
  const [total, setTotal] = useState(0)
  const [catalog, setCatalog] = useState<TaskType[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<{
    message: string
    requestId?: string
  } | null>(null)

  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [detail, setDetail] = useState<TaskDetails | null>(null)
  const [submitOpen, setSubmitOpen] = useState(false)
  const [busyId, setBusyId] = useState<string | null>(null)

  const reload = useCallback(() => {
    setTick((current) => current + 1)
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    taskList(
      {
        status: statusFilter === 'all' ? undefined : statusFilter,
        limit: PAGE_LIMIT,
        offset,
      },
      controller.signal,
    )
      .then((page) => {
        setTasks(page.items)
        setTotal(page.total)
        setError(null)
        setLoading(false)
      })
      .catch((caught: unknown) => {
        if (controller.signal.aborted) return
        setError({
          message: userMessage(caught, '无法加载后台任务列表。'),
          requestId: isApiError(caught) ? caught.requestId : undefined,
        })
        setLoading(false)
      })
    return () => controller.abort()
  }, [offset, statusFilter, tick])

  useEffect(() => {
    if (!canSubmit) return
    const controller = new AbortController()
    taskCatalog(controller.signal)
      .then((list) => setCatalog(list))
      .catch(() => undefined)
    return () => controller.abort()
  }, [canSubmit])

  useEffect(() => {
    if (!selectedId) return
    const controller = new AbortController()
    taskDetails(selectedId, controller.signal)
      .then((data) => setDetail(data))
      .catch(() => undefined)
    return () => controller.abort()
  }, [selectedId, tick])

  const counts = useMemo(() => {
    const active = tasks.filter(
      (item) => item.status === 'running' || item.status === 'queued',
    ).length
    const ok = tasks.filter((item) => item.status === 'succeeded').length
    const fail = tasks.filter(
      (item) => item.status === 'failed' || item.status === 'timed_out',
    ).length
    return { active, ok, fail }
  }, [tasks])

  const activeTask = useMemo(() => {
    if (!selectedId) return null
    return (
      (detail?.id === selectedId ? detail : null) ??
      tasks.find((item) => item.id === selectedId) ??
      null
    )
  }, [detail, selectedId, tasks])

  async function handleSubmit(kind: string) {
    setBusyId(`submit:${kind}`)
    try {
      await submitTask(kind)
      toast(`已提交「${taskLabel(kind)}」`, 'success')
      setSubmitOpen(false)
      reload()
    } catch (caught) {
      toast(userMessage(caught, '提交任务失败。'), 'error')
    } finally {
      setBusyId(null)
    }
  }

  async function handleCancel(task: TaskSummary) {
    setBusyId(`cancel:${task.id}`)
    try {
      await cancelTask(task.id)
      toast(`已请求取消 ${task.business_number}`, 'success')
      reload()
    } catch (caught) {
      toast(userMessage(caught, '取消任务失败。'), 'error')
    } finally {
      setBusyId(null)
    }
  }

  async function handleRetry(task: TaskSummary) {
    setBusyId(`retry:${task.id}`)
    try {
      await retryTask(task.id)
      toast(`已重新入队 ${task.business_number}`, 'success')
      reload()
    } catch (caught) {
      toast(userMessage(caught, '重试任务失败。'), 'error')
    } finally {
      setBusyId(null)
    }
  }

  const baseCount = Math.max(tasks.length, 1)

  return (
    <PlatformWorkspace
      actions={
        canSubmit ? (
          <Button
            variant="vermilion"
            leadingIcon={Plus}
            onClick={() => setSubmitOpen(true)}
          >
            提交维护任务
          </Button>
        ) : null
      }
    >
      <section className={styles.grid4} aria-label="后台任务概览">
        <div className={`${styles.card} ${styles.cardInk} ${styles.metricPad}`}>
          <div className={styles.metricTop}>
            <span>任务总数</span>
            <span className={styles.inkBadgeOk}>队列</span>
          </div>
          <div className={styles.metricVal}>{total}</div>
          <div className={styles.track}>
            <div
              className={`${styles.fill} ${styles.dotInkSuccess}`}
              style={{ width: total > 0 ? '100%' : '0%' }}
            />
          </div>
        </div>

        <div className={`${styles.card} ${styles.metricPad}`}>
          <div className={styles.metricTop}>
            <span className={styles.labelWithDot}>
              <span className={`${styles.dot} ${styles.dotBerry}`} />
              进行中 / 排队
            </span>
          </div>
          <div className={styles.metricVal}>{counts.active}</div>
          <div className={styles.track}>
            <div
              className={`${styles.fill} ${styles.dotBerry}`}
              style={{
                width: `${Math.round((counts.active / baseCount) * 100)}%`,
              }}
            />
          </div>
        </div>

        <div className={`${styles.card} ${styles.metricPad}`}>
          <div className={styles.metricTop}>
            <span className={styles.labelWithDot}>
              <span className={`${styles.dot} ${styles.dotViridian}`} />
              已完成
            </span>
          </div>
          <div className={styles.metricVal}>{counts.ok}</div>
          <div className={styles.track}>
            <div
              className={`${styles.fill} ${styles.dotViridian}`}
              style={{ width: `${Math.round((counts.ok / baseCount) * 100)}%` }}
            />
          </div>
        </div>

        <div className={`${styles.card} ${styles.metricPad}`}>
          <div className={styles.metricTop}>
            <span className={styles.labelWithDot}>
              <span className={`${styles.dot} ${styles.dotVermilion}`} />
              失败 / 超时
            </span>
          </div>
          <div className={styles.metricVal}>{counts.fail}</div>
          <div className={styles.track}>
            <div
              className={`${styles.fill} ${styles.dotVermilion}`}
              style={{
                width: `${Math.round((counts.fail / baseCount) * 100)}%`,
              }}
            />
          </div>
        </div>
      </section>

      <section className={styles.card}>
        <div className={styles.toolbar}>
          <SegmentedControl
            size="sm"
            ariaLabel="按任务状态筛选"
            options={STATUS_OPTIONS}
            value={statusFilter}
            onChange={(next) => {
              setStatusFilter(next)
              setOffset(0)
            }}
          />
          <span className={styles.codePill}>
            {tasks.length} / {total}
          </span>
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
            <Skeleton lines={5} />
          </div>
        ) : tasks.length === 0 ? (
          <div className={styles.pad}>
            <EmptyState title="暂无后台任务记录" />
          </div>
        ) : (
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>任务</th>
                  <th>编号</th>
                  <th>状态</th>
                  <th>重试次数</th>
                  <th>更新时间</th>
                  <th>操作</th>
                </tr>
              </thead>
              <tbody>
                {tasks.map((task) => {
                  const canDoCancel =
                    canCancel &&
                    (task.status === 'queued' || task.status === 'running')
                  const canDoRetry =
                    canRetry &&
                    (task.status === 'failed' ||
                      task.status === 'cancelled' ||
                      task.status === 'timed_out')

                  return (
                    <tr key={task.id} onClick={() => setSelectedId(task.id)}>
                      <td>
                        <div className={styles.cellTitle}>
                          {taskLabel(task.kind)}
                        </div>
                        <div className={styles.cellSub}>{task.kind}</div>
                      </td>
                      <td>
                        <span className={styles.codePill}>
                          {task.business_number}
                        </span>
                      </td>
                      <td>
                        <StatusBadge tone={STATUS_TONE[task.status]} dot>
                          {TASK_STATUS_LABELS[task.status]}
                        </StatusBadge>
                      </td>
                      <td className={styles.mono}>{task.attempt_count}</td>
                      <td className={styles.mono}>
                        {formatDateTime(task.updated_at)}
                      </td>
                      <td onClick={(event) => event.stopPropagation()}>
                        {canDoRetry ? (
                          <Button
                            variant="ghost"
                            size="sm"
                            leadingIcon={RotateCw}
                            loading={busyId === `retry:${task.id}`}
                            onClick={() => void handleRetry(task)}
                          >
                            重试
                          </Button>
                        ) : canDoCancel ? (
                          <Button
                            variant="ghost"
                            size="sm"
                            leadingIcon={XCircle}
                            loading={busyId === `cancel:${task.id}`}
                            onClick={() => void handleCancel(task)}
                          >
                            取消
                          </Button>
                        ) : (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setSelectedId(task.id)}
                          >
                            详情
                          </Button>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}

        <div className={styles.tableFooter}>
          <span>共 {total} 条任务</span>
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
        open={Boolean(activeTask)}
        title={activeTask ? taskLabel(activeTask.kind) : ''}
        subtitle={
          activeTask
            ? `${activeTask.business_number} · ${activeTask.kind}`
            : undefined
        }
        badge={
          activeTask ? (
            <StatusBadge tone={STATUS_TONE[activeTask.status]} dot>
              {TASK_STATUS_LABELS[activeTask.status]}
            </StatusBadge>
          ) : null
        }
        onClose={() => {
          setSelectedId(null)
          setDetail(null)
        }}
        footer={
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
        }
      >
        {activeTask ? (
          <>
            <div className={styles.kvGrid}>
              <div className={styles.kvBox}>
                <div className={styles.kvKey}>创建时间</div>
                <div className={styles.kvVal}>
                  {formatDateTime(activeTask.created_at)}
                </div>
              </div>
              <div className={styles.kvBox}>
                <div className={styles.kvKey}>尝试次数</div>
                <div className={styles.kvVal}>{activeTask.attempt_count}</div>
              </div>
              <div className={styles.kvBox}>
                <div className={styles.kvKey}>进度</div>
                <div className={styles.kvVal}>{activeTask.progress}%</div>
              </div>
              <div className={styles.kvBox}>
                <div className={styles.kvKey}>错误码</div>
                <div className={styles.kvVal}>
                  {activeTask.error_code ?? '—'}
                </div>
              </div>
            </div>

            <div>
              <div className={styles.kvKey} style={{ marginBottom: 8 }}>
                执行输出
              </div>
              <pre className={styles.codeBlock}>
                {JSON.stringify(
                  activeTask.result ?? { status: activeTask.status },
                  null,
                  2,
                )}
              </pre>
            </div>
          </>
        ) : null}
      </Drawer>

      <Drawer
        open={submitOpen}
        title="提交维护任务"
        onClose={() => setSubmitOpen(false)}
      >
        {catalog.length === 0 ? (
          <EmptyState title="暂无可提交任务类型" />
        ) : (
          catalog.map((item) => (
            <div key={item.kind} className={styles.submitCard}>
              <div>
                <div className={styles.cellTitle}>{taskLabel(item.kind)}</div>
                <div className={styles.cellSub}>
                  {item.kind} · {item.queue}
                </div>
              </div>
              <Button
                variant="vermilion"
                size="sm"
                leadingIcon={Play}
                loading={busyId === `submit:${item.kind}`}
                onClick={() => void handleSubmit(item.kind)}
              >
                提交
              </Button>
            </div>
          ))
        )}
      </Drawer>
    </PlatformWorkspace>
  )
}
