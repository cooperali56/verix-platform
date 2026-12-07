import {
  ArrowUpRight,
  CheckCircle2,
  History,
  Palette,
  RefreshCw,
  ShieldX,
} from 'lucide-react'
import { Link as RouterLink } from 'react-router-dom'

import {
  Button,
  EmptyState,
  ErrorState,
  Icon,
  PageHeader,
  PageSection,
  Skeleton,
  StatusBadge,
} from '@/design-system'
import { useAuth, hasPermission } from '@/modules/auth'
import { buildNavigation } from '@/layouts/app-shell/navigation'
import { useRecentVisits } from '@/layouts/app-shell/recent-visits'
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

  const activeTasks =
    tasks.status === 'success'
      ? tasks.data.items
          .filter(
            (task) =>
              task.actor_id === user.id &&
              ACTIVE_TASK_STATUSES.has(task.status),
          )
          .sort(
            (left, right) =>
              new Date(right.updated_at).getTime() -
              new Date(left.updated_at).getTime(),
          )
      : []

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

  function refreshAll() {
    projects.reload()
    tasks.reload()
  }

  return (
    <div className={styles.home}>
      <PageHeader
        eyebrow="工作台"
        title="质量工程工作台"
        description={
          <>你好，{user.username}。这里汇总你的待办、可见项目与最近访问。</>
        }
        actions={
          <Button
            variant="secondary"
            size="sm"
            leadingIcon={RefreshCw}
            loading={
              projects.status === 'loading' || tasks.status === 'loading'
            }
            onClick={refreshAll}
          >
            刷新工作台
          </Button>
        }
      />

      <div className={styles.grid}>
        <div className={styles.primaryColumn}>
          <PageSection
            title="工作概览"
            description="账号、权限与当前真实数据能力。"
            className={styles.panel}
          >
            <dl className={styles.overview}>
              <div className={styles.overviewRow}>
                <dt>当前账号</dt>
                <dd>
                  <span className={styles.account}>{user.username}</span>
                  <StatusBadge tone={user.is_admin ? 'success' : 'neutral'}>
                    {user.is_admin ? '管理员' : '成员'}
                  </StatusBadge>
                </dd>
              </div>
              <div className={styles.overviewRow}>
                <dt>可用权限</dt>
                <dd>{user.permissions.length} 项</dd>
              </div>
              <div className={styles.overviewRow}>
                <dt>可见项目</dt>
                <dd>
                  <ProjectSummary state={projects} canRead={canReadProjects} />
                </dd>
              </div>
            </dl>
          </PageSection>

          <PageSection
            title="我的待办"
            description="由当前账号提交且仍在处理中的任务。"
            className={`${styles.panel} ${styles.todoPanel}`}
            action={
              <Button
                variant="ghost"
                size="sm"
                leadingIcon={RefreshCw}
                onClick={tasks.reload}
                disabled={!canReadTasks}
              >
                刷新
              </Button>
            }
          >
            <TaskPanel
              state={tasks}
              canRead={canReadTasks}
              tasks={activeTasks}
            />
          </PageSection>
        </div>

        <div className={styles.secondaryColumn}>
          <PageSection
            title="快捷入口"
            description="仅展示已实现页面和可执行操作。"
            className={styles.panel}
          >
            <div className={styles.quickActions}>
              <Button
                variant="secondary"
                fullWidth
                leadingIcon={RefreshCw}
                onClick={refreshAll}
                loading={refreshing}
              >
                刷新工作台
              </Button>
              {import.meta.env.DEV ? (
                <RouterLink to="/design" className={styles.quickLink}>
                  <Icon icon={Palette} size="sm" />
                  设计系统预览
                  <Icon icon={ArrowUpRight} size="sm" />
                </RouterLink>
              ) : null}
            </div>
            <p className={styles.availability}>
              <StatusBadge tone="neutral">未接入</StatusBadge>
              项目详情与任务详情页面尚未接入；当前只提供概览和列表查看。
            </p>
          </PageSection>

          <PageSection
            title="最近访问"
            description="保留最近访问过的已实现页面。"
            className={styles.panel}
          >
            {visibleRecentVisits.length === 0 ? (
              <EmptyState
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
          </PageSection>
        </div>
      </div>
    </div>
  )
}

function ProjectSummary({
  state,
  canRead,
}: {
  state: ApiResource<Project[]>
  canRead: boolean
}) {
  if (!canRead) {
    return (
      <span className={styles.inlineState}>
        <StatusBadge tone="neutral">无权限</StatusBadge>
        当前账号缺少 `project:read` 权限。
      </span>
    )
  }
  if (state.status === 'loading') {
    return <Skeleton lines={2} width="100%" />
  }
  if (state.status === 'error') {
    if (isApiError(state.error) && state.error.status === 403) {
      return (
        <span className={styles.inlineState}>
          <StatusBadge tone="neutral">无权限</StatusBadge>
          {state.error.message}
        </span>
      )
    }
    return (
      <span className={styles.inlineState}>
        <StatusBadge tone="failure">不可用</StatusBadge>
        {state.error.message}
        <Button variant="ghost" size="sm" onClick={state.reload}>
          重试
        </Button>
      </span>
    )
  }
  if (state.status !== 'success' || state.data.length === 0) {
    return <span className={styles.muted}>暂无可见项目。</span>
  }
  return (
    <div className={styles.projectSummary}>
      <span className={styles.muted}>共 {state.data.length} 个</span>
      <ul>
        {state.data.slice(0, 3).map((project) => (
          <li key={project.id}>
            <strong>{project.name}</strong>
            <code>{project.business_number}</code>
          </li>
        ))}
      </ul>
      {state.data.length > 3 ? (
        <span className={styles.muted}>另有 {state.data.length - 3} 个</span>
      ) : null}
    </div>
  )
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
        icon={ShieldX}
        title="无权限查看待办"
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
          icon={ShieldX}
          title="无权限查看待办"
          description="当前账号缺少 task:read 权限，无法读取任务数据。"
        />
      )
    }
    return (
      <ErrorState
        title="待办加载失败"
        description={userMessage(state.error, '任务数据暂时不可用。')}
        requestId={isApiError(state.error) ? state.error.requestId : undefined}
        onRetry={state.reload}
      />
    )
  }

  if (tasks.length === 0) {
    return (
      <EmptyState
        icon={CheckCircle2}
        title="暂无待办"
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
              <span>进度 {task.progress}%</span>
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
