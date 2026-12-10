import { useEffect, useState } from 'react'
import { Activity, RefreshCw } from 'lucide-react'

import {
  Button,
  EmptyState,
  Skeleton,
  StatusBadge,
  Surface,
} from '@/design-system'
import { isApiError } from '@/shared/api'
import {
  useApiResource,
  type ApiResource,
} from '@/shared/hooks/use-api-resource'
import { formatShortTimestamp } from '@/shared/lib/date-time'

import {
  AUDIT_OUTCOME_LABELS,
  AUDIT_OUTCOME_TONES,
  auditActionLabel,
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

const FILTERS: Array<{ value: AuditCategory | ''; label: string }> = [
  { value: '', label: '全部' },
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
      const page = await latestAuditEvents(category || undefined, 5, signal)
      return { category, page }
    },
    canReadAudit,
  )

  const reloadAudit = audit.reload
  useEffect(() => {
    if (refreshSignal > 0 && canReadAudit) reloadAudit()
  }, [canReadAudit, refreshSignal, reloadAudit])

  const source = canReadAudit ? 'audit' : canReadTasks ? 'tasks' : 'none'
  const auditItems =
    audit.data?.category === category ? audit.data.page.items : []
  const taskItems = tasks.data
    ? [...tasks.data.items]
        .filter((task) => task.actor_id === userId)
        .sort(
          (a, b) =>
            new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime(),
        )
        .slice(0, 5)
    : []

  const auditForbidden =
    audit.status === 'error' &&
    isApiError(audit.error) &&
    audit.error.status === 403

  return (
    <Surface className={styles.activityCard}>
      <div className={styles.cardHead}>
        <h2 className={styles.cardTitle}>最近动态</h2>
        {source === 'audit' ? (
          <div className={styles.seg} role="group" aria-label="动态分类">
            {FILTERS.map((item) => (
              <button
                key={item.value || 'all'}
                type="button"
                className={[
                  styles.segBtn,
                  category === item.value ? styles.segActive : '',
                ]
                  .filter(Boolean)
                  .join(' ')}
                aria-pressed={category === item.value}
                onClick={() => setCategory(item.value)}
              >
                {item.label}
              </button>
            ))}
          </div>
        ) : null}
      </div>

      {source === 'none' ? (
        <EmptyState size="compact" icon={Activity} title="暂无可展示动态" />
      ) : source === 'audit' ? (
        audit.status === 'loading' && !audit.data ? (
          <Skeleton lines={4} height={36} />
        ) : audit.status === 'error' && !audit.data ? (
          <EmptyState
            size="compact"
            icon={Activity}
            title={auditForbidden ? '无权限查看动态' : '动态加载失败'}
            action={
              auditForbidden ? undefined : (
                <Button
                  variant="secondary"
                  size="sm"
                  leadingIcon={RefreshCw}
                  onClick={audit.reload}
                >
                  重试
                </Button>
              )
            }
          />
        ) : auditItems.length === 0 ? (
          <EmptyState size="compact" icon={Activity} title="暂无记录" />
        ) : (
          <ul className={styles.activityList}>
            {auditItems.map((event) => (
              <li key={event.id} className={styles.activityRow}>
                <span
                  className={[
                    styles.actDot,
                    event.category === 'security'
                      ? styles.dotVermilion
                      : event.category === 'login'
                        ? styles.dotViridian
                        : styles.dotCobalt,
                  ].join(' ')}
                  aria-hidden="true"
                />
                <span className={styles.actTitle}>
                  {auditActionLabel(event.action)}
                </span>
                <span className={styles.actTime}>
                  {formatShortTimestamp(event.occurred_at)}
                </span>
                <StatusBadge tone={AUDIT_OUTCOME_TONES[event.outcome]}>
                  {AUDIT_OUTCOME_LABELS[event.outcome]}
                </StatusBadge>
              </li>
            ))}
          </ul>
        )
      ) : tasks.status === 'loading' && !tasks.data ? (
        <Skeleton lines={4} height={36} />
      ) : taskItems.length === 0 ? (
        <EmptyState size="compact" icon={Activity} title="暂无任务动态" />
      ) : (
        <ul className={styles.activityList}>
          {taskItems.map((task) => (
            <li key={task.id} className={styles.activityRow}>
              <span
                className={[styles.actDot, styles.dotCobalt].join(' ')}
                aria-hidden="true"
              />
              <span className={styles.actTitle}>
                {taskKindLabel(task.kind)}
              </span>
              <span className={styles.actTime}>
                {formatShortTimestamp(task.updated_at)}
              </span>
              <StatusBadge tone={TASK_STATUS_TONES[task.status]}>
                {TASK_STATUS_LABELS[task.status]}
              </StatusBadge>
            </li>
          ))}
        </ul>
      )}
    </Surface>
  )
}
