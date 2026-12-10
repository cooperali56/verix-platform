import { useMemo, useState } from 'react'
import {
  Activity,
  Clock3,
  FolderKanban,
  LayoutGrid,
  RefreshCw,
} from 'lucide-react'
import { Link as RouterLink } from 'react-router-dom'

import {
  Button,
  EmptyState,
  Icon,
  Skeleton,
  Surface,
  useToast,
} from '@/design-system'
import { buildNavigationLeaves } from '@/layouts/app-shell/navigation'
import { useRecentVisits } from '@/layouts/app-shell/recent-visits'
import { getSharedProfile } from '@/modules/account/api'
import { hasPermission, useAuth } from '@/modules/auth'
import { usePlatformConfig } from '@/shared/config/platform-config'
import { useApiResource } from '@/shared/hooks/use-api-resource'
import { useDocumentTitle } from '@/shared/lib/use-document-title'

import { ActivityCard } from './activity-card'
import {
  ACTIVE_TASK_STATUSES,
  listProjects,
  listTasks,
  systemHealth,
} from './api'
import { HealthCard } from './health-card'
import styles from './home-page.module.css'
import { TaskActivityChart } from './task-activity-chart'

const SPINE_TONES = ['cobalt', 'vermilion', 'viridian', 'marigold'] as const

export function HomePage() {
  const { platformName } = usePlatformConfig()
  useDocumentTitle(`首页 · ${platformName}`)

  const { state } = useAuth()
  const { toast } = useToast()
  const user = state.status === 'authenticated' ? state.user : null
  const [auditRefresh, setAuditRefresh] = useState(0)

  const canReadProjects = hasPermission(user, 'project:read')
  const canReadTasks = hasPermission(user, 'task:read')
  const canReadHealth = hasPermission(user, 'system:read')
  const canReadAudit = hasPermission(user, 'audit:read')

  const profile = useApiResource(
    'home-profile',
    () => getSharedProfile(user?.id ?? ''),
    Boolean(user),
  )
  const projects = useApiResource(
    'home-projects',
    listProjects,
    canReadProjects,
  )
  const tasks = useApiResource('home-tasks', listTasks, canReadTasks)
  const health = useApiResource('home-health', systemHealth, canReadHealth)

  const leaves = useMemo(() => buildNavigationLeaves(user), [user])
  const allowedPaths = useMemo(() => leaves.map((leaf) => leaf.to), [leaves])
  const recent = useRecentVisits('/app', user?.id, allowedPaths)

  if (!user) return null

  const displayName =
    profile.data?.display_name || profile.data?.username || user.username
  const projectList = projects.data ?? []
  const projectCount =
    canReadProjects && projects.data ? projects.data.length : undefined
  const activeTaskCount =
    canReadTasks && tasks.data
      ? tasks.data.items.filter(
          (task) =>
            task.actor_id === user.id && ACTIVE_TASK_STATUSES.has(task.status),
        ).length
      : undefined
  const isHealthy = health.data?.status === 'ready'

  const refreshing =
    (profile.status === 'loading' && Boolean(profile.data)) ||
    (canReadProjects &&
      projects.status === 'loading' &&
      Boolean(projects.data)) ||
    (canReadTasks && tasks.status === 'loading' && Boolean(tasks.data)) ||
    (canReadHealth && health.status === 'loading' && Boolean(health.data))

  function refreshAll() {
    profile.reload()
    if (canReadProjects) projects.reload()
    if (canReadTasks) tasks.reload()
    if (canReadHealth) health.reload()
    if (canReadAudit) setAuditRefresh((current) => current + 1)
    toast('概览已刷新')
  }

  return (
    <div className={styles.home}>
      <header className={styles.masthead}>
        <h1 className={styles.mastheadTitle}>
          <span>
            欢迎回来，{displayName}
            <span className={styles.titleDot}>.</span>
          </span>
          {canReadHealth && health.data ? (
            <span
              className={isHealthy ? styles.livePillOk : styles.livePillWarn}
            >
              <span className={styles.pulseDot} aria-hidden="true" />
              {isHealthy ? '运行正常' : '需关注'}
            </span>
          ) : null}
        </h1>

        <div className={styles.mastheadActions}>
          <Button
            variant="secondary"
            leadingIcon={RefreshCw}
            loading={refreshing}
            onClick={refreshAll}
          >
            刷新概览
          </Button>
        </div>
      </header>

      <section className={styles.kpiGrid} aria-label="核心指标">
        {canReadProjects ? (
          <article className={styles.kpiCard}>
            <div className={[styles.kpiBar, styles.barCobalt].join(' ')} />
            <div className={styles.kpiHead}>
              <span>可见项目</span>
              <Icon
                icon={FolderKanban}
                size="sm"
                className={styles.kpiIconCobalt}
              />
            </div>
            <div className={styles.kpiBody}>
              <div>
                {projects.status === 'loading' && !projects.data ? (
                  <Skeleton width={48} height={34} />
                ) : (
                  <div className={[styles.kpiVal, 'vx-tabular'].join(' ')}>
                    {projectCount ?? '—'}
                  </div>
                )}
                <span className={[styles.kpiTag, styles.tagCobalt].join(' ')}>
                  PRJ
                </span>
              </div>
              <svg
                width="64"
                height="32"
                viewBox="0 0 68 32"
                aria-hidden="true"
              >
                <rect
                  x="4"
                  y="18"
                  width="9"
                  height="12"
                  rx="2.5"
                  fill="var(--vx-color-cobalt-soft)"
                />
                <rect
                  x="18"
                  y="12"
                  width="9"
                  height="18"
                  rx="2.5"
                  fill="var(--vx-color-cobalt-soft)"
                />
                <rect
                  x="32"
                  y="15"
                  width="9"
                  height="15"
                  rx="2.5"
                  fill="var(--vx-color-cobalt)"
                  opacity="0.6"
                />
                <rect
                  x="46"
                  y="5"
                  width="9"
                  height="25"
                  rx="2.5"
                  fill="var(--vx-color-cobalt)"
                />
              </svg>
            </div>
          </article>
        ) : null}

        {canReadTasks ? (
          <article className={styles.kpiCard}>
            <div className={[styles.kpiBar, styles.barVermilion].join(' ')} />
            <div className={styles.kpiHead}>
              <span>处理中任务</span>
              <Icon
                icon={Activity}
                size="sm"
                className={styles.kpiIconVermilion}
              />
            </div>
            <div className={styles.kpiBody}>
              <div>
                {tasks.status === 'loading' && !tasks.data ? (
                  <Skeleton width={48} height={34} />
                ) : (
                  <div className={[styles.kpiVal, 'vx-tabular'].join(' ')}>
                    {activeTaskCount ?? '—'}
                  </div>
                )}
                <span
                  className={[styles.kpiTag, styles.tagVermilion].join(' ')}
                >
                  执行中
                </span>
              </div>
              <svg
                width="70"
                height="32"
                viewBox="0 0 74 32"
                fill="none"
                aria-hidden="true"
              >
                <path
                  d="M2 24C12 24 16 14 26 16C36 18 42 7 52 12C60 16 64 8 72 6"
                  stroke="var(--vx-color-accent-default)"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                />
                <circle
                  cx="72"
                  cy="6"
                  r="3.5"
                  fill="var(--vx-color-accent-default)"
                />
              </svg>
            </div>
          </article>
        ) : null}

        <article className={styles.kpiCard}>
          <div className={[styles.kpiBar, styles.barViridian].join(' ')} />
          <div className={styles.kpiHead}>
            <span>可访问入口</span>
            <Icon
              icon={LayoutGrid}
              size="sm"
              className={styles.kpiIconViridian}
            />
          </div>
          <div className={styles.kpiBody}>
            <div>
              <div className={[styles.kpiVal, 'vx-tabular'].join(' ')}>
                {leaves.length}
              </div>
              <span className={[styles.kpiTag, styles.tagViridian].join(' ')}>
                已授权
              </span>
            </div>
            <div className={styles.miniGridArt} aria-hidden="true">
              <span className={styles.dotViridian} />
              <span className={styles.dotViridian} />
              <span className={styles.dotCobalt} />
              <span className={styles.dotCobalt} />
              <span className={styles.dotMarigold} />
              <span className={styles.dotBerry} />
            </div>
          </div>
        </article>
      </section>

      <section
        className={[styles.bentoUpper, canReadHealth ? '' : styles.bentoSingle]
          .filter(Boolean)
          .join(' ')}
      >
        <Surface className={styles.trendCard}>
          <div className={styles.cardHead}>
            <h2 className={styles.cardTitle}>
              {canReadTasks ? '任务活动趋势' : '工作范围'}
            </h2>
          </div>

          {canReadTasks ? (
            <TaskActivityChart
              tasks={tasks.data?.items ?? []}
              loading={tasks.status === 'loading'}
              failed={tasks.status === 'error' && !tasks.data}
              onRetry={tasks.reload}
            />
          ) : (
            <EmptyState
              size="compact"
              icon={Activity}
              title="当前账号未开通任务趋势视图"
            />
          )}
        </Surface>

        {canReadHealth ? (
          <HealthCard state={health} onRetry={health.reload} />
        ) : null}
      </section>

      <section className={styles.bentoLower}>
        <Surface className={styles.projectsCard}>
          <div className={styles.cardHead}>
            <h2 className={styles.cardTitle}>可见项目</h2>
            {projectCount !== undefined ? (
              <span className={styles.countChip}>{projectCount}</span>
            ) : null}
          </div>

          {!canReadProjects ? (
            <EmptyState
              size="compact"
              icon={FolderKanban}
              title="当前账号无项目查看权限"
            />
          ) : projects.status === 'loading' && !projects.data ? (
            <Skeleton lines={3} height={48} />
          ) : projects.status === 'error' && !projects.data ? (
            <EmptyState
              size="compact"
              icon={FolderKanban}
              title="项目列表加载失败"
              action={
                <Button
                  variant="secondary"
                  size="sm"
                  leadingIcon={RefreshCw}
                  onClick={projects.reload}
                >
                  重试
                </Button>
              }
            />
          ) : projectList.length === 0 ? (
            <EmptyState
              size="compact"
              icon={FolderKanban}
              title="暂无可见项目"
            />
          ) : (
            <ul className={styles.projectList}>
              {projectList.slice(0, 5).map((project, index) => {
                const tone = SPINE_TONES[index % SPINE_TONES.length]
                return (
                  <li
                    key={project.id}
                    className={[
                      styles.projectRow,
                      styles[`spine_${tone}`],
                    ].join(' ')}
                  >
                    <span className={styles.projectName}>{project.name}</span>
                    <span
                      className={[
                        styles.projectCode,
                        styles[`tag_${tone}`],
                        'vx-mono',
                      ].join(' ')}
                    >
                      {project.business_number}
                    </span>
                  </li>
                )
              })}
            </ul>
          )}

          {recent.length > 0 ? (
            <div className={styles.recentBar}>
              <span className={styles.recentLabel}>
                <Icon icon={Clock3} size="xs" />
                最近访问
              </span>
              <div className={styles.recentChips}>
                {recent.slice(0, 4).map((visit) => (
                  <RouterLink
                    key={visit.to}
                    to={visit.to}
                    className={styles.recentChip}
                  >
                    {visit.label}
                  </RouterLink>
                ))}
              </div>
            </div>
          ) : null}
        </Surface>

        <ActivityCard
          canReadAudit={canReadAudit}
          canReadTasks={canReadTasks}
          tasks={tasks}
          userId={user.id}
          refreshSignal={auditRefresh}
        />
      </section>
    </div>
  )
}
