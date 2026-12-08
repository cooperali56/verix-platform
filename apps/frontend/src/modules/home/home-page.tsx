import { RefreshCw, Search } from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'

import {
  Button,
  CommandPalette,
  type CommandPaletteItem,
} from '@/design-system'
import { useRecentVisits } from '@/layouts/app-shell/recent-visits'
import { getSharedProfile } from '@/modules/account/api'
import { hasPermission, useAuth } from '@/modules/auth'
import { useApiResource } from '@/shared/hooks/use-api-resource'
import { useDocumentTitle } from '@/shared/lib/use-document-title'

import { ActivityCard } from './activity-card'
import {
  ACTIVE_TASK_STATUSES,
  listProjects,
  listTasks,
  systemHealth,
} from './api'
import { buildHomeLinks } from './home-links'
import { HealthCard } from './health-card'
import styles from './home-page.module.css'
import { OverviewCard } from './overview-card'
import { QuickAccess } from './quick-access'

export function HomePage() {
  useDocumentTitle('工作空间 · VERIX')
  const { state } = useAuth()
  const navigate = useNavigate()
  const user = state.status === 'authenticated' ? state.user : null
  const [commandOpen, setCommandOpen] = useState(false)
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

  const links = useMemo(() => (user ? buildHomeLinks(user) : []), [user])
  const allowedPaths = useMemo(() => links.map((link) => link.to), [links])
  const recent = useRecentVisits('/app', user?.id, allowedPaths)

  const activeTaskCount =
    tasks.data && user
      ? tasks.data.items.filter(
          (task) =>
            task.actor_id === user.id && ACTIVE_TASK_STATUSES.has(task.status),
        ).length
      : undefined

  const refreshing =
    (profile.status === 'loading' && Boolean(profile.data)) ||
    (canReadProjects &&
      projects.status === 'loading' &&
      Boolean(projects.data)) ||
    (canReadTasks && tasks.status === 'loading' && Boolean(tasks.data)) ||
    (canReadHealth && health.status === 'loading' && Boolean(health.data))

  const commandItems = useMemo<CommandPaletteItem[]>(
    () =>
      links.map((link) => ({
        id: link.id,
        label: link.label,
        description: `${link.moduleLabel} · ${link.description}`,
        to: link.to,
        icon: link.displayIcon,
        keywords: link.keywords,
      })),
    [links],
  )

  const closeCommand = useCallback(() => setCommandOpen(false), [])
  const selectCommand = useCallback(
    (item: CommandPaletteItem) => {
      navigate(item.to)
    },
    [navigate],
  )

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.isComposing) return
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        setCommandOpen((current) => !current)
      }
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [])

  if (!user) return null

  const displayName =
    profile.data?.display_name || profile.data?.username || user.username

  function refreshAll() {
    profile.reload()
    if (canReadProjects) projects.reload()
    if (canReadTasks) tasks.reload()
    if (canReadHealth) health.reload()
    if (canReadAudit) setAuditRefresh((current) => current + 1)
  }

  return (
    <div className={styles.home}>
      <header className={styles.headline}>
        <div className={styles.headlineCopy}>
          <h1>
            欢迎回来，{displayName}
            <span className={styles.titleDot}>.</span>
          </h1>
        </div>
        <div className={styles.headlineActions}>
          <Button
            variant="secondary"
            leadingIcon={Search}
            onClick={() => setCommandOpen(true)}
            aria-keyshortcuts="Control+K Meta+K"
          >
            搜索或跳转
            <kbd className={styles.kbd}>Ctrl / ⌘ K</kbd>
          </Button>
          <Button
            variant="ghost"
            leadingIcon={RefreshCw}
            loading={refreshing}
            onClick={refreshAll}
          >
            刷新概览
          </Button>
        </div>
      </header>

      <div className={styles.bento}>
        <OverviewCard
          projects={projects}
          tasks={tasks}
          canReadProjects={canReadProjects}
          canReadTasks={canReadTasks}
          activeTaskCount={activeTaskCount}
          accessibleEntryCount={links.length}
          onRetry={() => {
            if (canReadProjects) projects.reload()
            if (canReadTasks) tasks.reload()
          }}
          className={canReadHealth ? undefined : styles.spanFull}
        />

        {canReadHealth ? (
          <HealthCard state={health} onRetry={health.reload} />
        ) : null}

        <div className={styles.sectionHead}>
          <h2>开始工作</h2>
        </div>

        <QuickAccess
          links={links}
          recent={recent}
          onOpenCommand={() => setCommandOpen(true)}
        />

        <ActivityCard
          canReadAudit={canReadAudit}
          canReadTasks={canReadTasks}
          tasks={tasks}
          userId={user.id}
          refreshSignal={auditRefresh}
        />
      </div>

      <CommandPalette
        open={commandOpen}
        items={commandItems}
        onSelect={selectCommand}
        onClose={closeCommand}
      />
    </div>
  )
}
