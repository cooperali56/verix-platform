import {
  Activity,
  AlertCircle,
  CheckCircle2,
  Clock3,
  FolderKanban,
  History,
  Info,
  RefreshCw,
  ShieldX,
} from 'lucide-react'
import type { ReactNode } from 'react'
import { Link as RouterLink } from 'react-router-dom'

import {
  Button,
  EmptyState,
  Icon,
  Metric,
  PageSection,
  Skeleton,
  StatusBadge,
  Surface,
  Timeline,
  TimelineItem,
  WorkspaceHero,
} from '@/design-system'
import { buildNavigation } from '@/layouts/app-shell/navigation'
import { useRecentVisits } from '@/layouts/app-shell/recent-visits'
import { hasPermission, useAuth } from '@/modules/auth'
import { isApiError } from '@/shared/api'
import {
  useApiResource,
  type ApiResource,
} from '@/shared/hooks/use-api-resource'
import { useDocumentTitle } from '@/shared/lib/use-document-title'

import {
  ACTIVE_TASK_STATUSES,
  TASK_STATUS_LABELS,
  TASK_STATUS_TONES,
  formatDateTime,
  listProjects,
  listTasks,
  taskKindLabel,
  type Project,
  type TaskPage,
  type TaskSummary,
} from './api'
import styles from './home-page.module.css'

export function HomePage() {
  useDocumentTitle('质量工程工作台 · VERIX')
  const { state } = useAuth()
  const user = state.status === 'authenticated' ? state.user : null
  const canReadProjects = hasPermission(user, 'project:read')
  const canReadTasks = hasPermission(user, 'task:read')
  const projects = useApiResource(
    'home-projects',
    listProjects,
    canReadProjects,
  )
  const tasks = useApiResource('home-tasks', listTasks, canReadTasks)
  const recentVisits = useRecentVisits('/app')

  if (!user) return null

  const refreshing =
    (projects.status === 'loading' && projects.data !== undefined) ||
    (tasks.status === 'loading' && tasks.data !== undefined)

  const userTasks =
    tasks.status === 'success'
      ? tasks.data.items.filter((task) => task.actor_id === user.id)
      : []
  const activeTasks = userTasks
    .filter((task) => ACTIVE_TASK_STATUSES.has(task.status))
    .sort(
      (left, right) =>
        new Date(right.updated_at).getTime() -
        new Date(left.updated_at).getTime(),
    )
  const workRecords = userTasks.filter(
    (task) => !ACTIVE_TASK_STATUSES.has(task.status),
  )
  const activityTasks = [...userTasks]
    .sort(
      (left, right) =>
        new Date(right.updated_at).getTime() -
        new Date(left.updated_at).getTime(),
    )
    .slice(0, 4)

  const visibleTargets = new Set(
    buildNavigation(user, { dev: false }).flatMap((group) =>
      group.items.flatMap((item) => [
        item.to,
        ...(item.children?.map((child) => child.to) ?? []),
      ]),
    ),
  )
  const visibleRecentVisits = recentVisits.filter((visit) =>
    visibleTargets.has(visit.to),
  )

  const taskMetric = taskMetricFor(
    tasks,
    canReadTasks,
    activeTasks.length,
    '处理中任务',
    '当前没有处理中的任务。',
    '由你提交且仍在处理中。',
  )
  const recordMetric = taskMetricFor(
    tasks,
    canReadTasks,
    workRecords.length,
    '工作记录',
    '暂无工作记录',
    '已完成或结束的任务。',
  )

  function refreshAll() {
    projects.reload()
    tasks.reload()
  }

  return (
    <div className={styles.home}>
      <WorkspaceHero
        eyebrow="VERIX · 质量工程工作空间"
        title={<>你好，{user.username}</>}
        description="让质量工程更精准，更高效。今天从这里继续你的工作。"
        actions={
          <Button
            variant="ghost"
            size="sm"
            leadingIcon={RefreshCw}
            loading={refreshing}
            onClick={refreshAll}
          >
            刷新
          </Button>
        }
      />

      <div className={styles.overviewGrid}>
        <ProjectFeature state={projects} canRead={canReadProjects} />
        <Surface variant="standard" className={styles.metricModule}>
          <Metric
            icon={Info}
            iconTone="info"
            label={taskMetric.label}
            value={taskMetric.value}
            hint={taskMetric.hint}
            loading={taskMetric.loading}
          />
        </Surface>
        <Surface variant="standard" className={styles.metricModule}>
          <Metric
            icon={Clock3}
            iconTone="accent"
            label={recordMetric.label}
            value={recordMetric.value}
            hint={recordMetric.hint}
            loading={recordMetric.loading}
          />
        </Surface>
      </div>

      <div className={styles.bento}>
        <div className={styles.primaryColumn}>
          <Surface variant="standard" className={styles.workModule}>
            <PageSection
              id="work"
              title="我的工作"
              description="由你提交且仍在处理中的任务。"
            >
              <TaskPanel
                state={tasks}
                canRead={canReadTasks}
                tasks={activeTasks}
              />
            </PageSection>
          </Surface>

          <Surface variant="subtle" className={styles.recentModule}>
            <PageSection title="最近访问">
              {visibleRecentVisits.length === 0 ? (
                <EmptyState
                  size="compact"
                  icon={History}
                  title="暂无最近访问"
                />
              ) : (
                <ul className={styles.recentList}>
                  {visibleRecentVisits.map((visit) => (
                    <li key={visit.to}>
                      <RouterLink to={visit.to} className={styles.recentLink}>
                        <Icon icon={History} size="sm" />
                        {visit.label}
                      </RouterLink>
                    </li>
                  ))}
                </ul>
              )}
            </PageSection>
          </Surface>
        </div>

        <Surface variant="standard" className={styles.activityModule}>
          <PageSection title="工作动态" description="最近任务状态更新。">
            <ActivityTimeline
              state={tasks}
              canRead={canReadTasks}
              tasks={activityTasks}
            />
          </PageSection>
        </Surface>
      </div>
    </div>
  )
}

function ProjectFeature({
  state,
  canRead,
}: {
  state: ApiResource<Project[]>
  canRead: boolean
}) {
  const loading = canRead && state.status === 'loading'
  const projects = canRead && state.status === 'success' ? state.data : []
  const unavailable =
    !canRead ||
    state.status === 'error' ||
    (!loading && state.status !== 'success') ||
    projects.length === 0

  let hint = '暂无可见项目。'
  if (!canRead) hint = '当前账号无项目读取权限。'
  else if (state.status === 'error') hint = '项目数据暂不可用。'
  else if (loading) hint = '正在读取项目。'

  return (
    <Surface variant="feature" className={styles.projectModule}>
      <div className={styles.featureHeader}>
        <span className={styles.featureIcon} aria-hidden="true">
          <Icon icon={FolderKanban} size="sm" />
        </span>
        <p className={styles.featureLabel}>可见项目</p>
      </div>
      <div className={styles.featureValue}>
        {loading ? (
          <Skeleton width={64} height={32} />
        ) : canRead && state.status === 'success' ? (
          state.data.length
        ) : (
          '—'
        )}
      </div>
      {unavailable ? (
        <p className={styles.featureHint}>{hint}</p>
      ) : (
        <ul className={styles.featureList}>
          {projects.slice(0, 3).map((project) => (
            <li key={project.id}>
              <span>{project.name}</span>
              <code>{project.business_number}</code>
            </li>
          ))}
        </ul>
      )}
    </Surface>
  )
}

function taskMetricFor(
  state: ApiResource<TaskPage>,
  canRead: boolean,
  count: number,
  label: string,
  emptyHint: string,
  nonEmptyHint: string,
): { value: ReactNode; hint: string; loading: boolean; label: string } {
  if (!canRead) {
    return {
      value: '—',
      hint: '当前账号无任务读取权限。',
      loading: false,
      label,
    }
  }
  if (state.status === 'loading') {
    return { value: '—', hint: '正在读取任务。', loading: true, label }
  }
  if (state.status === 'error') {
    return { value: '—', hint: '任务数据暂不可用。', loading: false, label }
  }
  if (state.status !== 'success') {
    return { value: 0, hint: emptyHint, loading: false, label }
  }
  return {
    value: count,
    hint: count === 0 ? emptyHint : nonEmptyHint,
    loading: false,
    label,
  }
}

function TaskPanel({
  state,
  canRead,
  tasks,
}: {
  state: ApiResource<TaskPage>
  canRead: boolean
  tasks: TaskSummary[]
}) {
  if (!canRead) {
    return (
      <EmptyState size="compact" icon={ShieldX} title="无权限查看工作列表" />
    )
  }

  if (state.status === 'loading' && !state.data) {
    return (
      <div className={styles.skeletonStack}>
        <Skeleton lines={3} />
      </div>
    )
  }

  if (state.status === 'error') {
    if (isApiError(state.error) && state.error.status === 403) {
      return (
        <EmptyState size="compact" icon={ShieldX} title="无权限查看工作列表" />
      )
    }
    return (
      <EmptyState
        size="compact"
        icon={AlertCircle}
        title="工作列表暂不可用"
        action={
          <Button variant="ghost" size="sm" onClick={state.reload}>
            重试
          </Button>
        }
      />
    )
  }

  if (tasks.length === 0) {
    return (
      <EmptyState size="compact" icon={CheckCircle2} title="暂无处理中的工作" />
    )
  }

  return (
    <div className={styles.taskContent}>
      <ul className={styles.taskList}>
        {tasks.map((task) => (
          <li key={task.id} className={styles.taskItem}>
            <div className={styles.taskHeading}>
              <div className={styles.taskTitle}>
                <strong>{taskKindLabel(task.kind)}</strong>
                <code>{task.business_number}</code>
              </div>
              <StatusBadge tone={TASK_STATUS_TONES[task.status] ?? 'neutral'}>
                {TASK_STATUS_LABELS[task.status] ?? task.status}
              </StatusBadge>
            </div>
            <div className={styles.taskMeta}>
              <div
                className={styles.progressTrack}
                role="progressbar"
                aria-label={`${taskKindLabel(task.kind)}进度`}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={task.progress}
              >
                <span
                  className={styles.progressValue}
                  style={{ width: `${task.progress}%` }}
                />
              </div>
              <span>{task.progress}%</span>
              <span>更新于 {formatDateTime(task.updated_at)}</span>
            </div>
          </li>
        ))}
      </ul>
      {state.status === 'success' &&
      state.data.total > state.data.items.length ? (
        <p className={styles.muted}>
          仅统计最近 {state.data.items.length} 条任务。
        </p>
      ) : null}
    </div>
  )
}

function ActivityTimeline({
  state,
  canRead,
  tasks,
}: {
  state: ApiResource<TaskPage>
  canRead: boolean
  tasks: TaskSummary[]
}) {
  if (!canRead) {
    return (
      <EmptyState size="compact" icon={ShieldX} title="无权限查看工作动态" />
    )
  }

  if (state.status === 'loading' && !state.data) {
    return <Skeleton lines={3} />
  }

  if (state.status === 'error') {
    return (
      <EmptyState
        size="compact"
        icon={AlertCircle}
        title="工作动态暂不可用"
        action={
          <Button variant="ghost" size="sm" onClick={state.reload}>
            重试
          </Button>
        }
      />
    )
  }

  if (tasks.length === 0) {
    return <EmptyState size="compact" icon={Activity} title="暂无工作动态" />
  }

  return (
    <Timeline>
      {tasks.map((task) => (
        <TimelineItem
          key={task.id}
          title={
            <>
              {taskKindLabel(task.kind)} <code>{task.business_number}</code>
            </>
          }
          tone={TASK_STATUS_TONES[task.status] ?? 'neutral'}
          meta={
            <>
              {TASK_STATUS_LABELS[task.status] ?? task.status} ·{' '}
              {formatDateTime(task.updated_at)}
            </>
          }
        />
      ))}
    </Timeline>
  )
}
