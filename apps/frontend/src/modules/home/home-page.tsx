import {
  AlertCircle,
  Boxes,
  CheckCircle2,
  History,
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
  WorkspaceHero,
} from '@/design-system'
import { buildNavigation } from '@/layouts/app-shell/navigation'
import { useRecentVisits } from '@/layouts/app-shell/recent-visits'
import { hasPermission, useAuth } from '@/modules/auth'
import { isApiError, userMessage } from '@/shared/api'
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
  const workRecords = userTasks
    .filter((task) => !ACTIVE_TASK_STATUSES.has(task.status))
    .sort(
      (left, right) =>
        new Date(right.updated_at).getTime() -
        new Date(left.updated_at).getTime(),
    )

  const visibleGroups = buildNavigation(user, { dev: import.meta.env.DEV })
  const visibleTargets = new Set(
    visibleGroups.flatMap((group) =>
      group.items.flatMap((item) => [
        item.to,
        ...(item.children?.map((child) => child.to) ?? []),
      ]),
    ),
  )
  const visibleRecentVisits = recentVisits.filter((visit) =>
    visibleTargets.has(visit.to),
  )

  const projectMetric = projectMetricFor(projects, canReadProjects)
  const taskMetric = taskMetricFor(
    tasks,
    canReadTasks,
    activeTasks.length,
    '处理中任务',
    '由你提交且仍在处理中。',
  )
  const recordMetric = taskMetricFor(
    tasks,
    canReadTasks,
    workRecords.length,
    '工作记录',
    '已完成或结束的任务。',
    '最近完成或结束的任务。',
  )

  function refreshAll() {
    projects.reload()
    tasks.reload()
  }

  return (
    <div className={styles.home}>
      <WorkspaceHero
        eyebrow="VERIX · 质量工程工作空间"
        title={
          <>
            你好，<span className={styles.heroAccent}>{user.username}</span>
          </>
        }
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

      <div className={styles.metrics} id="overview" aria-label="工作数据概览">
        <Metric
          label="可见项目"
          value={projectMetric.value}
          hint={projectMetric.hint}
          loading={projectMetric.loading}
          className={styles.metric}
        />
        <Metric
          label={taskMetric.label}
          value={taskMetric.value}
          hint={taskMetric.hint}
          loading={taskMetric.loading}
          className={styles.metric}
        />
        <Metric
          label={recordMetric.label}
          value={recordMetric.value}
          hint={recordMetric.hint}
          loading={recordMetric.loading}
          className={styles.metric}
        />
      </div>

      <div className={styles.grid}>
        <Surface className={styles.workSurface}>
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

        <div className={styles.sideColumn}>
          <Surface className={styles.sideSurface}>
            <PageSection
              title="工作记录与最近访问"
              description="已完成记录与本机访问历史。"
            >
              <div className={styles.recordBlock}>
                <h3 className={styles.subheading}>工作记录</h3>
                <WorkRecordPanel
                  state={tasks}
                  canRead={canReadTasks}
                  records={workRecords.slice(0, 3)}
                />
              </div>
              <div className={styles.recordBlock}>
                <h3 className={styles.subheading}>最近访问</h3>
                {visibleRecentVisits.length === 0 ? (
                  <EmptyState
                    size="compact"
                    icon={History}
                    title="暂无最近访问"
                    description="访问过的页面会显示在这里。"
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
              </div>
            </PageSection>
          </Surface>

          <Surface tone="muted" className={styles.capability}>
            <div className={styles.capabilityHeader}>
              <div className={styles.capabilityTitle}>
                <Icon icon={Boxes} size="sm" />
                <h2>能力边界</h2>
              </div>
              <StatusBadge tone="neutral">仅展示已实现</StatusBadge>
            </div>
            <div className={styles.capabilityLinks}>
              <a href="#overview">项目概览</a>
              <a href="#work">我的工作</a>
              <span className={styles.capabilityMuted}>
                项目详情与任务详情 · 未接入
              </span>
            </div>
          </Surface>
        </div>
      </div>
    </div>
  )
}

function projectMetricFor(
  state: ApiResource<Project[]>,
  canRead: boolean,
): { value: ReactNode; hint: string; loading: boolean } {
  if (!canRead) {
    return { value: '—', hint: '当前账号无项目读取权限。', loading: false }
  }
  if (state.status === 'loading') {
    return { value: '—', hint: '正在读取项目。', loading: true }
  }
  if (state.status === 'error') {
    return { value: '—', hint: '项目数据暂不可用。', loading: false }
  }
  if (state.status !== 'success' || state.data.length === 0) {
    return { value: 0, hint: '暂无可见项目。', loading: false }
  }
  return {
    value: state.data.length,
    hint: state.data
      .slice(0, 3)
      .map((project) => project.name)
      .join(' · '),
    loading: false,
  }
}

function taskMetricFor(
  state: ApiResource<TaskPage>,
  canRead: boolean,
  count: number,
  label: string,
  emptyHint: string,
  nonEmptyHint?: string,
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
    hint: count === 0 ? emptyHint : (nonEmptyHint ?? `${count} 项需要关注。`),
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
      <EmptyState
        size="compact"
        icon={ShieldX}
        title="无权限查看工作列表"
        description="当前账号缺少 task:read 权限，无法读取任务数据。"
      />
    )
  }

  if (state.status === 'loading' && !state.data) {
    return (
      <div className={styles.skeletonStack}>
        <Skeleton lines={4} />
      </div>
    )
  }

  if (state.status === 'error') {
    if (isApiError(state.error) && state.error.status === 403) {
      return (
        <EmptyState
          size="compact"
          icon={ShieldX}
          title="无权限查看工作列表"
          description="当前账号缺少 task:read 权限，无法读取任务数据。"
        />
      )
    }
    return (
      <EmptyState
        size="compact"
        icon={AlertCircle}
        title="工作列表暂不可用"
        description={userMessage(state.error, '任务数据暂时不可用。')}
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
      <EmptyState
        size="compact"
        icon={CheckCircle2}
        title="暂无处理中的工作"
        description="当前没有由你提交且仍在处理中的任务。"
      />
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

function WorkRecordPanel({
  state,
  canRead,
  records,
}: {
  state: ApiResource<TaskPage>
  canRead: boolean
  records: TaskSummary[]
}) {
  if (!canRead) {
    return (
      <EmptyState
        size="compact"
        icon={ShieldX}
        title="无权限查看工作记录"
        description="当前账号缺少 task:read 权限。"
      />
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
        title="工作记录暂不可用"
        description="任务数据暂时不可用。"
      />
    )
  }

  if (records.length === 0) {
    return (
      <EmptyState
        size="compact"
        icon={CheckCircle2}
        title="暂无工作记录"
        description="已完成或结束的任务会显示在这里。"
      />
    )
  }

  return (
    <ul className={styles.recordList}>
      {records.map((task) => (
        <li key={task.id} className={styles.recordItem}>
          <div className={styles.recordTitle}>
            <strong>{taskKindLabel(task.kind)}</strong>
            <code>{task.business_number}</code>
          </div>
          <div className={styles.recordMeta}>
            <StatusBadge tone={TASK_STATUS_TONES[task.status] ?? 'neutral'}>
              {TASK_STATUS_LABELS[task.status] ?? task.status}
            </StatusBadge>
            <span>{formatDateTime(task.updated_at)}</span>
          </div>
        </li>
      ))}
    </ul>
  )
}
