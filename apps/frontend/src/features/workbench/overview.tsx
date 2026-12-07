import { useQuery } from '@tanstack/react-query'
import { Link, useNavigate } from '@tanstack/react-router'
import {
  ArrowUpRight,
  Box,
  ChevronRight,
  Clock,
  Command,
  Folder,
  Grid2X2,
  Layers,
  Settings,
  ShieldCheck,
  UserRound,
} from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import { Button } from '@/components/ui/button'
import { ManagementCard, MetricCard } from '@/components/ui/management-display'
import { OrbitHomeLayout } from '@/design-system/orbit-home-layout'
import { can, usePermissions, useSession } from '@/features/auth'
import { projectsQuery } from '@/features/projects'
import { SystemHealth } from '@/features/system'

import type { WorkspacePage } from './navigation'
import { OrbitField } from './orbit-field'
import { readVisits } from './recent-visits'
import { useWorkspaceStore } from './store'

export function OverviewPage({
  assetCount,
  pages,
}: {
  assetCount: number
  pages: readonly WorkspacePage[]
}) {
  const { t, i18n } = useTranslation(['workbench', 'common'])
  const permissions = usePermissions()
  const user = useSession((state) =>
    state.session.kind === 'authenticated' ? state.session.user : undefined,
  )
  const [visits] = useState(() => (user ? readVisits(user.id) : []))
  const openPalette = useWorkspaceStore((state) => state.setPaletteOpen)
  const navigate = useNavigate()
  const showProjects = can(permissions, 'project:read')
  const showAssets = can(permissions, 'frontend_asset:read')
  const showHealth = can(permissions, 'system:read')
  const projects = useQuery({ ...projectsQuery, enabled: showProjects })
  const visibleProjects =
    showProjects && !projects.isError ? (projects.data ?? []) : []
  const allowedPages = pages.filter((page) => can(permissions, page.permission))
  const management = allowedPages.filter(({ group }) => group === 'platform')
  const assetRoute = showAssets ? '/frontend-assets' : '/components'
  const assetLabel = t(showAssets ? 'frontendAssets' : 'components')
  const recent = visits
    .flatMap((visit) => {
      const page = allowedPages.find(({ routeId }) => visit.routeId === routeId)
      const project = visibleProjects.find(({ id }) => id === visit.projectId)
      if (!page || (page.scope === 'project' && !project)) return []
      return [{ visit, page, project }]
    })
    .slice(0, 4)
  const date = new Intl.DateTimeFormat(i18n.resolvedLanguage, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: 'numeric',
  })
  const shortcuts = [
    ...(showProjects
      ? [{ to: '/projects', label: t('projects'), icon: Folder }]
      : []),
    ...(management[0]
      ? [{ to: management[0].path, label: t('platform'), icon: ShieldCheck }]
      : []),
    { to: assetRoute, label: assetLabel, icon: Box },
    { to: '/account/profile', label: t('profile'), icon: UserRound },
    { to: '/account/preferences', label: t('settings'), icon: Settings },
  ]

  return (
    <OrbitHomeLayout
      heading={
        <header className="orbit-home-header">
          <h1 className="section-title">{t('overview')}</h1>
          {showProjects && (
            <label className="flex flex-wrap items-center gap-2 text-sm">
              <Folder className="size-4" aria-hidden="true" />
              {t('projectSpace')}
              <select
                className="role-input max-w-56"
                aria-label={t('projectSpace')}
                value=""
                disabled={visibleProjects.length === 0}
                onChange={(event) => {
                  const project = visibleProjects.find(
                    ({ id }) => id === event.currentTarget.value,
                  )
                  if (project)
                    void navigate({
                      to: '/projects/$projectId',
                      params: { projectId: project.id },
                    })
                }}
              >
                <option value="">{t('allProjects')}</option>
                {visibleProjects.map(({ id, name }) => (
                  <option key={id} value={id}>
                    {name}
                  </option>
                ))}
              </select>
            </label>
          )}
        </header>
      }
      hero={
        <section
          className="orbit-hero orbit-surface"
          aria-labelledby="orbit-hero-title"
        >
          <OrbitField />
          <div className="orbit-hero-copy">
            {user && (
              <p className="orbit-eyebrow">
                {t('welcome', { name: user.username })}
              </p>
            )}
            <h2 id="orbit-hero-title">
              {t('homeHeadline')}
              <span>{t('homeAccent')}</span>
            </h2>
            <p className="orbit-hero-description">{t('homeDescription')}</p>
          </div>
          <div className="orbit-hero-actions">
            <Button asChild className="orbit-hero-primary">
              <Link to={showProjects ? '/projects' : assetRoute}>
                <ArrowUpRight aria-hidden="true" />
                {showProjects ? t('openProjects') : assetLabel}
              </Link>
            </Button>
            <Button
              variant="outline"
              className="orbit-hero-secondary"
              onClick={() => openPalette(true)}
            >
              <Command aria-hidden="true" />
              {t('openPalette')}
            </Button>
          </div>
        </section>
      }
      recent={
        <section
          className="orbit-home-recent"
          aria-labelledby="orbit-home-recent"
        >
          <h2 className="section-title" id="orbit-home-recent">
            {t('continueWork')}
          </h2>
          <p className="text-sm text-muted-foreground">{t('recentVisits')}</p>
          {recent.length === 0 ? (
            <p className="orbit-home-recent-empty text-sm text-muted-foreground">
              {t('noRecentVisits')}
            </p>
          ) : (
            <ul className="grid min-w-0 gap-2">
              {recent.map(({ visit, page, project }) => {
                const Icon = page.icon
                return (
                  <li
                    key={JSON.stringify([
                      visit.routeId,
                      visit.projectId,
                      visit.schedules,
                    ])}
                    className="min-w-0"
                  >
                    <Link
                      className="orbit-home-recent-link"
                      to={page.path}
                      params={project ? { projectId: project.id } : {}}
                      search={
                        page.path === '/platform/tasks' && visit.schedules
                          ? { view: 'schedules' }
                          : {}
                      }
                    >
                      <Icon aria-hidden="true" />
                      <strong>
                        {project
                          ? project.name
                          : t(
                              visit.schedules
                                ? 'systemMaintenance'
                                : page.label,
                            )}
                      </strong>
                      <time dateTime={new Date(visit.time).toISOString()}>
                        {date.format(visit.time)}
                      </time>
                      <ChevronRight aria-hidden="true" />
                    </Link>
                  </li>
                )
              })}
            </ul>
          )}
        </section>
      }
      metrics={
        (showProjects || showAssets || management.length > 0) && (
          <section className="grid min-w-0 gap-3">
            <h2 className="section-title">{t('workspaceOverview')}</h2>
            <div className="orbit-home-metrics">
              {showProjects && (
                <MetricCard
                  label={t('visibleProjects')}
                  value={
                    projects.isPending || projects.isError
                      ? '—'
                      : visibleProjects.length
                  }
                  icon={Folder}
                />
              )}
              {showAssets && (
                <MetricCard
                  label={t('registeredAssets')}
                  value={assetCount}
                  icon={Layers}
                />
              )}
              {management.length > 0 && (
                <MetricCard
                  label={t('availableManagement')}
                  value={management.length}
                  icon={ShieldCheck}
                />
              )}
            </div>
          </section>
        )
      }
      workspace={
        <section className="grid min-w-0 gap-3">
          <h2 className="section-title">{t('workspace')}</h2>
          <div className="orbit-home-shortcuts">
            {shortcuts.map(({ to, label, icon: Icon }) => (
              <Link
                className="orbit-home-shortcut rounded-lg focus-visible:outline-2 focus-visible:outline-ring"
                to={to}
                key={to}
              >
                <ManagementCard>
                  <div>
                    <Icon aria-hidden="true" />
                  </div>
                  <strong>{label}</strong>
                  <ArrowUpRight
                    className="orbit-home-shortcut-arrow"
                    aria-hidden="true"
                  />
                </ManagementCard>
              </Link>
            ))}
          </div>
        </section>
      }
      status={
        showHealth ? (
          <SystemHealth variant="topology" />
        ) : (
          <section className="orbit-home-tools">
            <ManagementCard>
              <h2 className="section-title">{t('workbenchResources')}</h2>
              <Button variant="outline" onClick={() => openPalette(true)}>
                <Clock aria-hidden="true" />
                {t('palette')}
              </Button>
              <Button asChild variant="outline">
                <Link to="/components">
                  <Grid2X2 aria-hidden="true" />
                  {t('components')}
                </Link>
              </Button>
            </ManagementCard>
          </section>
        )
      }
    />
  )
}
