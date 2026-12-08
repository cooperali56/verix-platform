import { FolderKanban, KeyRound, RefreshCw } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'

import { Button, Icon, Skeleton, Surface } from '@/design-system'
import type { ApiResource } from '@/shared/hooks/use-api-resource'

import type { Project, TaskPage } from './api'
import styles from './home-page.module.css'
import { TaskActivityChart } from './task-activity-chart'

export type OverviewCardProps = {
  projects: ApiResource<Project[]>
  tasks: ApiResource<TaskPage>
  canReadProjects: boolean
  canReadTasks: boolean
  activeTaskCount: number | undefined
  accessibleEntryCount: number
  onRetry: () => void
  className?: string
}

type Fact = {
  label: string
  value: number | undefined
  loading: boolean
  failed: boolean
  icon: LucideIcon
}

export function OverviewCard({
  projects,
  tasks,
  canReadProjects,
  canReadTasks,
  activeTaskCount,
  accessibleEntryCount,
  onRetry,
  className,
}: OverviewCardProps) {
  const projectCount =
    canReadProjects && projects.data ? projects.data.length : undefined
  const refreshing =
    (canReadTasks && tasks.status === 'loading' && Boolean(tasks.data)) ||
    (canReadProjects && projects.status === 'loading' && Boolean(projects.data))
  const hasError =
    (canReadTasks && tasks.status === 'error') ||
    (canReadProjects && projects.status === 'error')
  const hasStaleData =
    (canReadTasks && tasks.status === 'error' && Boolean(tasks.data)) ||
    (canReadProjects && projects.status === 'error' && Boolean(projects.data))

  const facts: Fact[] = []
  if (canReadProjects) {
    facts.push({
      label: '可见项目',
      value: projectCount,
      loading: projects.status === 'loading' && !projects.data,
      failed: projects.status === 'error' && !projects.data,
      icon: FolderKanban,
    })
  }
  if (canReadTasks) {
    facts.push({
      label: '处理中任务',
      value: activeTaskCount,
      loading: tasks.status === 'loading' && !tasks.data,
      failed: tasks.status === 'error' && !tasks.data,
      icon: KeyRound,
    })
  }
  facts.push({
    label: '可访问入口',
    value: accessibleEntryCount,
    loading: false,
    failed: false,
    icon: KeyRound,
  })

  return (
    <Surface
      variant="open"
      className={[styles.overviewPanel, className].filter(Boolean).join(' ')}
    >
      <div className={styles.overviewHead}>
        <div>
          <h2>{canReadTasks ? '任务活动趋势' : '当前可见的工作范围'}</h2>
        </div>
        {hasError || refreshing ? (
          <div className={styles.overviewTools}>
            {refreshing ? (
              <span className={styles.refreshing} role="status">
                更新中
              </span>
            ) : null}
            {hasStaleData ? (
              <span className={styles.refreshing}>显示上次数据</span>
            ) : null}
            {hasError ? (
              <Button
                variant="secondary"
                size="sm"
                leadingIcon={RefreshCw}
                onClick={onRetry}
              >
                重试
              </Button>
            ) : null}
          </div>
        ) : null}
      </div>

      {canReadTasks ? (
        <TaskActivityChart
          tasks={tasks.data?.items ?? []}
          loading={tasks.status === 'loading'}
          failed={tasks.status === 'error' && !tasks.data}
          stale={tasks.status === 'error' && Boolean(tasks.data)}
          onRetry={onRetry}
        />
      ) : (
        <FallbackMetrics
          canReadProjects={canReadProjects}
          projectCount={projectCount}
          projectLoading={projects.status === 'loading' && !projects.data}
          projectFailed={projects.status === 'error' && !projects.data}
          accessibleEntryCount={accessibleEntryCount}
        />
      )}

      <ul className={styles.overviewFacts} aria-label="当前工作范围">
        {facts.map((fact) => (
          <li key={fact.label}>
            <span>
              <Icon icon={fact.icon} size="sm" />
              {fact.label}
            </span>
            {fact.value === undefined ? (
              fact.loading ? (
                <Skeleton width={30} height={18} />
              ) : (
                <strong>—</strong>
              )
            ) : (
              <strong>{fact.value}</strong>
            )}
          </li>
        ))}
      </ul>
    </Surface>
  )
}

function FallbackMetrics({
  canReadProjects,
  projectCount,
  projectLoading,
  projectFailed,
  accessibleEntryCount,
}: {
  canReadProjects: boolean
  projectCount: number | undefined
  projectLoading: boolean
  projectFailed: boolean
  accessibleEntryCount: number
}) {
  return (
    <div className={styles.fallbackMetrics}>
      <div className={styles.fallbackPrimary}>
        <span className={styles.metricIcon} aria-hidden="true">
          <Icon icon={canReadProjects ? FolderKanban : KeyRound} size="md" />
        </span>
        <div>
          <p className={styles.metricLabel}>
            {canReadProjects ? '可见项目' : '可访问入口'}
          </p>
          {projectCount === undefined && projectLoading ? (
            <Skeleton width={82} height={44} />
          ) : (
            <strong className={styles.metricValue}>
              {projectFailed && projectCount === undefined
                ? '—'
                : canReadProjects
                  ? projectCount
                  : accessibleEntryCount}
            </strong>
          )}
          <p className={styles.metricHint}>
            {projectFailed
              ? '项目数据暂不可用'
              : canReadProjects
                ? '当前账号可见范围'
                : '按当前权限生成'}
          </p>
        </div>
      </div>
      {canReadProjects ? (
        <div className={styles.fallbackSecondary}>
          <span>可访问入口</span>
          <strong>{accessibleEntryCount}</strong>
          <span>按当前权限生成</span>
        </div>
      ) : null}
    </div>
  )
}
