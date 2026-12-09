import {
  Activity,
  ArrowRight,
  KeyRound,
  RefreshCw,
  Settings,
  ShieldAlert,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link as RouterLink } from 'react-router-dom'

import {
  Button,
  EmptyState,
  Icon,
  PageSection,
  Skeleton,
  StatusBadge,
  Surface,
} from '@/design-system'
import { isApiError } from '@/shared/api'
import type { ApiResource } from '@/shared/hooks/use-api-resource'
import { useApiResource } from '@/shared/hooks/use-api-resource'
import { formatShortTimestamp } from '@/shared/lib/date-time'

import {
  AUDIT_CATEGORY_LABELS,
  AUDIT_OUTCOME_LABELS,
  AUDIT_OUTCOME_TONES,
  auditActionLabel,
  auditModuleLabel,
} from './activity-labels'
import {
  TASK_STATUS_LABELS,
  TASK_STATUS_TONES,
  latestAuditEvents,
  taskKindLabel,
  type AuditCategory,
  type TaskPage,
} from './api'
import styles from './home-page.module.css'

const CATEGORY_ICONS: Record<AuditCategory, LucideIcon> = {
  login: KeyRound,
  operation: Settings,
  security: ShieldAlert,
}

const FILTER_OPTIONS: Array<{ value: AuditCategory | ''; label: string }> = [
  { value: '', label: '全部类型' },
  { value: 'login', label: '登录' },
  { value: 'operation', label: '操作' },
  { value: 'security', label: '安全' },
]

export function ActivityCard({
  canReadAudit,
  canReadTasks,
  tasks,
  userId,
  refreshSignal,
}: {
  canReadAudit: boolean
  canReadTasks: boolean
  tasks: ApiResource<TaskPage>
  userId: string
  refreshSignal: number
}) {
  const [category, setCategory] = useState<AuditCategory | ''>('')
  const audit = useApiResource(
    `home-audit:${category || 'all'}`,
    async (signal) => {
      const page = await latestAuditEvents(category || undefined, 4, signal)
      return { category, page }
    },
    canReadAudit,
  )
  const auditReload = audit.reload

  useEffect(() => {
    if (refreshSignal > 0) auditReload()
  }, [auditReload, refreshSignal])

  const source = canReadAudit ? 'audit' : canReadTasks ? 'tasks' : 'none'
  const auditMatchesCategory = audit.data?.category === category
  const auditData =
    audit.status === 'success' || auditMatchesCategory
      ? audit.data?.page
      : undefined
  const auditLoading = audit.status === 'loading'
  const auditStale = audit.status === 'error' && Boolean(auditData)
  const auditForbidden =
    audit.status === 'error' &&
    isApiError(audit.error) &&
    audit.error.status === 403

  const taskRows = tasks.data
    ? [...tasks.data.items]
        .filter((task) => task.actor_id === userId)
        .sort(
          (left, right) =>
            new Date(right.updated_at).getTime() -
            new Date(left.updated_at).getTime(),
        )
        .slice(0, 4)
    : []
  const taskLoading = tasks.status === 'loading'
  const taskStale = tasks.status === 'error' && Boolean(tasks.data)
  const taskForbidden =
    tasks.status === 'error' &&
    isApiError(tasks.error) &&
    tasks.error.status === 403

  function sourceError() {
    if (source === 'audit') {
      return (
        audit.status === 'error' &&
        !audit.data && (
          <EmptyState
            size="compact"
            icon={Activity}
            title={auditForbidden ? '无权限查看平台动态' : '最近动态暂不可用'}
            description={
              auditForbidden
                ? '当前账号缺少 audit:read。'
                : '审计事件读取失败，请稍后重试。'
            }
            action={
              auditForbidden ? undefined : (
                <Button variant="ghost" size="sm" onClick={audit.reload}>
                  重试
                </Button>
              )
            }
          />
        )
      )
    }
    return (
      tasks.status === 'error' &&
      !tasks.data && (
        <EmptyState
          size="compact"
          icon={Activity}
          title={taskForbidden ? '无权限查看任务动态' : '最近动态暂不可用'}
          description={
            taskForbidden
              ? '当前账号缺少 task:read。'
              : '任务动态读取失败，请稍后重试。'
          }
          action={
            taskForbidden ? undefined : (
              <Button variant="ghost" size="sm" onClick={tasks.reload}>
                重试
              </Button>
            )
          }
        />
      )
    )
  }

  return (
    <Surface className={styles.activityPanel}>
      <PageSection
        title="最近动态"
        action={
          source === 'audit' ? (
            <div className={styles.activityTools}>
              {auditLoading && Boolean(auditData) ? (
                <span className={styles.refreshing} role="status">
                  更新中
                </span>
              ) : null}
              <label className={styles.filterLabel}>
                <span className={styles.visuallyHidden}>动态类型</span>
                <select
                  className={styles.filter}
                  value={category}
                  onChange={(event) =>
                    setCategory(event.target.value as AuditCategory | '')
                  }
                  aria-label="动态类型"
                >
                  {FILTER_OPTIONS.map((option) => (
                    <option key={option.value || 'all'} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          ) : source === 'tasks' && taskLoading && tasks.data ? (
            <span className={styles.refreshing} role="status">
              更新中
            </span>
          ) : null
        }
      >
        {source === 'none' ? (
          <EmptyState
            size="compact"
            icon={ShieldAlert}
            title="无动态读取权限"
            description="需要 audit:read 或 task:read 才能查看动态。"
          />
        ) : source === 'audit' ? (
          <>
            {auditLoading && !auditData ? <Skeleton lines={4} /> : null}
            {auditStale ? (
              <p className={styles.staleNote}>
                刷新失败，显示上次审计结果。
                <Button
                  variant="ghost"
                  size="sm"
                  leadingIcon={RefreshCw}
                  onClick={audit.reload}
                >
                  重试
                </Button>
              </p>
            ) : null}
            {auditData ? (
              auditData.items.length > 0 ? (
                <ul className={styles.activityList}>
                  {auditData.items.map((event) => {
                    const Glyph = CATEGORY_ICONS[event.category]
                    return (
                      <li key={event.id} className={styles.activityItem}>
                        <span
                          className={styles.activityIcon}
                          aria-hidden="true"
                        >
                          <Icon icon={Glyph} size="sm" />
                        </span>
                        <div className={styles.activityCopy}>
                          <strong>{auditActionLabel(event.action)}</strong>
                          <span>
                            {auditModuleLabel(event.module)} ·{' '}
                            {AUDIT_CATEGORY_LABELS[event.category]} ·{' '}
                            <time
                              className={styles.activityTime}
                              dateTime={event.occurred_at}
                            >
                              {formatShortTimestamp(event.occurred_at)}
                            </time>
                          </span>
                        </div>
                        <StatusBadge
                          tone={AUDIT_OUTCOME_TONES[event.outcome]}
                          withDot={false}
                        >
                          {AUDIT_OUTCOME_LABELS[event.outcome]}
                        </StatusBadge>
                      </li>
                    )
                  })}
                </ul>
              ) : (
                <EmptyState size="compact" icon={Activity} title="暂无动态" />
              )
            ) : (
              sourceError()
            )}
            {canReadAudit ? (
              <RouterLink className={styles.panelLink} to="/app/platform/audit">
                全部审计记录 <Icon icon={ArrowRight} size="sm" />
              </RouterLink>
            ) : null}
          </>
        ) : (
          <>
            {taskLoading && !tasks.data ? <Skeleton lines={4} /> : null}
            {taskStale ? (
              <p className={styles.staleNote}>
                刷新失败，显示上次任务结果。
                <Button
                  variant="ghost"
                  size="sm"
                  leadingIcon={RefreshCw}
                  onClick={tasks.reload}
                >
                  重试
                </Button>
              </p>
            ) : null}
            {tasks.data ? (
              taskRows.length > 0 ? (
                <ul className={styles.activityList}>
                  {taskRows.map((task) => (
                    <li key={task.id} className={styles.activityItem}>
                      <span className={styles.activityIcon} aria-hidden="true">
                        <Icon icon={Activity} size="sm" />
                      </span>
                      <div className={styles.activityCopy}>
                        <strong>{taskKindLabel(task.kind)}</strong>
                        <span>
                          {task.business_number} ·{' '}
                          <time
                            className={styles.activityTime}
                            dateTime={task.updated_at}
                          >
                            {formatShortTimestamp(task.updated_at)}
                          </time>
                        </span>
                      </div>
                      <StatusBadge
                        tone={TASK_STATUS_TONES[task.status] ?? 'neutral'}
                        withDot={false}
                      >
                        {TASK_STATUS_LABELS[task.status] ?? task.status}
                      </StatusBadge>
                    </li>
                  ))}
                </ul>
              ) : (
                <EmptyState size="compact" icon={Activity} title="暂无动态" />
              )
            ) : (
              sourceError()
            )}
            {canReadTasks ? (
              <RouterLink className={styles.panelLink} to="/app/platform/tasks">
                全部任务 <Icon icon={ArrowRight} size="sm" />
              </RouterLink>
            ) : null}
          </>
        )}
      </PageSection>
    </Surface>
  )
}
