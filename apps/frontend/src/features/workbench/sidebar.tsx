import { Fragment, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { createLink } from '@tanstack/react-router'
import {
  ChevronDown,
  PanelLeft,
  Search,
  ShieldCheck,
  Wrench,
} from 'lucide-react'
import type { ComponentProps, ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'

import { cn } from '@/lib/utils'

import {
  platformSections,
  type ProjectLocation,
  type WorkspacePage,
} from './navigation'

export function NavigationRail({
  pages,
  project,
  routeId,
  schedules,
  collapsed,
  onToggleCollapsed,
  onOpenPalette,
}: {
  pages: readonly WorkspacePage[]
  project?: ProjectLocation
  routeId?: string
  schedules: boolean
  collapsed: boolean
  onToggleCollapsed: () => void
  onOpenPalette: () => void
}) {
  const { t } = useTranslation('workbench')
  const globalPages = pages.filter((page) => page.scope === 'global')
  const businessPages = globalPages.filter((page) => page.group === 'business')
  const developerPages = globalPages.filter(
    (page) => page.group === 'developer',
  )
  const platformPages = globalPages
    .filter((page) => page.group === 'platform')
    .sort((first, second) => first.order - second.order)
  const projectPages = pages.filter((page) => page.scope === 'project')
  const workbench = businessPages.find((page) => page.path === '/')
  const projects = businessPages.find((page) => page.path === '/projects')
  const inPlatform = platformPages.some((page) => page.routeId === routeId)
  const inDeveloper = developerPages.some((page) => page.routeId === routeId)
  // Domain expansion follows the active route until the user toggles it.
  const [platformOverride, setPlatformOverride] = useState<boolean | null>(null)
  const [developerOverride, setDeveloperOverride] = useState<boolean | null>(
    null,
  )
  const platformOpen = platformOverride ?? inPlatform
  const developerOpen = developerOverride ?? inDeveloper

  const toggleDomain = (open: boolean, setOpen: (open: boolean) => void) => {
    if (collapsed) {
      onToggleCollapsed()
      setOpen(true)
      return
    }
    setOpen(!open)
  }

  return (
    <nav
      id="workspace-navigation"
      className="rail-nav"
      aria-label={t('workspace')}
    >
      <div className="rail-scroll">
        {workbench && (
          <RailLink
            page={workbench}
            selected={workbench.routeId === routeId}
            collapsed={collapsed}
          />
        )}
        {projects && (
          <RailLink
            page={projects}
            selected={projects.routeId === routeId}
            collapsed={collapsed}
          />
        )}
        {projectPages.map((page) => (
          <RailLink
            key={page.routeId}
            page={page}
            projectId={project?.id}
            selected={page.routeId === routeId}
            collapsed={collapsed}
            sub
          />
        ))}
        {platformPages.length > 0 && (
          <RailDomain
            id="platform"
            icon={ShieldCheck}
            label={t('platform')}
            open={platformOpen}
            current={inPlatform}
            collapsed={collapsed}
            onToggle={() => toggleDomain(platformOpen, setPlatformOverride)}
          >
            {platformSections.map((section) => {
              const items = platformPages.filter(
                (page) => page.platformSection === section,
              )
              if (!items.length) return null
              return (
                <div key={section} className="orbit-rail-group">
                  <p className="orbit-rail-group-title">{t(section)}</p>
                  {items.map((item) => (
                    <Fragment key={item.routeId}>
                      <RailLink
                        page={item}
                        search={
                          item.path === '/platform/tasks' ? {} : undefined
                        }
                        selected={
                          item.routeId === routeId &&
                          !(item.path === '/platform/tasks' && schedules)
                        }
                        collapsed={false}
                        sub
                      />
                      {item.path === '/platform/tasks' && (
                        <RailLink
                          page={{ ...item, label: 'systemMaintenance' }}
                          search={{ view: 'schedules' }}
                          selected={item.routeId === routeId && schedules}
                          collapsed={false}
                          sub
                        />
                      )}
                    </Fragment>
                  ))}
                </div>
              )
            })}
          </RailDomain>
        )}
        {developerPages.length > 0 && (
          <RailDomain
            id="developer"
            icon={Wrench}
            label={t('developerTools')}
            open={developerOpen}
            current={inDeveloper}
            collapsed={collapsed}
            onToggle={() => toggleDomain(developerOpen, setDeveloperOverride)}
          >
            {developerPages.map((page) => (
              <RailLink
                key={page.routeId}
                page={page}
                selected={page.routeId === routeId}
                collapsed={false}
                sub
              />
            ))}
          </RailDomain>
        )}
      </div>

      <div className="orbit-rail-footer">
        <button
          type="button"
          className="rail-item orbit-rail-footer-item"
          aria-label={t(collapsed ? 'expandSidebar' : 'collapseSidebar')}
          title={t(collapsed ? 'expandSidebar' : 'collapseSidebar')}
          aria-controls="workspace-navigation"
          onClick={onToggleCollapsed}
        >
          <PanelLeft aria-hidden="true" className="size-5 shrink-0" />
          <span className="rail-label">{t('collapseSidebar')}</span>
        </button>
        <button
          type="button"
          className="rail-item orbit-rail-footer-item"
          aria-label={t('search')}
          title={t('search')}
          onClick={onOpenPalette}
        >
          <Search aria-hidden="true" className="size-5 shrink-0" />
          <span className="rail-label">{t('search')}</span>
        </button>
      </div>
    </nav>
  )
}

function RailDomain({
  id,
  icon: Icon,
  label,
  open,
  current,
  collapsed,
  onToggle,
  children,
}: {
  id: string
  icon: LucideIcon
  label: string
  open: boolean
  current: boolean
  collapsed: boolean
  onToggle: () => void
  children: ReactNode
}) {
  return (
    <div className="orbit-rail-domain" data-open={open || undefined}>
      <button
        type="button"
        className={cn(
          'rail-item orbit-rail-domain-header',
          current && 'is-current',
        )}
        aria-expanded={open}
        aria-controls={`rail-${id}`}
        aria-current={current && collapsed ? 'page' : undefined}
        title={label}
        onClick={onToggle}
      >
        <Icon
          aria-hidden="true"
          className="size-5 shrink-0"
          strokeWidth={1.75}
        />
        <span className="rail-label">{label}</span>
        <ChevronDown
          aria-hidden="true"
          className="orbit-rail-chevron size-3.5 shrink-0"
        />
      </button>
      {open && !collapsed && (
        <div id={`rail-${id}`} className="orbit-rail-sublist">
          {children}
        </div>
      )}
    </div>
  )
}

const RailAnchor = createLink(function RailAnchor({
  current,
  children,
  ...props
}: ComponentProps<'a'> & { current?: 'page' }) {
  return (
    <a {...props} aria-current={current}>
      {children}
    </a>
  )
})

function RailLink({
  page,
  icon,
  label,
  projectId,
  selected,
  collapsed,
  sub = false,
  search,
}: {
  page: WorkspacePage
  icon?: LucideIcon
  label?: string
  projectId?: string
  selected: boolean
  collapsed: boolean
  sub?: boolean
  search?: { view?: 'schedules' }
}) {
  const { t } = useTranslation('workbench')
  const Icon = icon ?? page.icon
  const text = label ?? t(page.label)
  return (
    <RailAnchor
      to={page.path}
      params={page.scope === 'project' && projectId ? { projectId } : undefined}
      search={search}
      current={selected ? 'page' : undefined}
      activeOptions={{ exact: true }}
      title={text}
      aria-label={collapsed ? text : undefined}
      className={cn(
        'rail-item orbit-rail-item',
        collapsed && 'justify-center',
        sub && 'orbit-rail-item-sub',
      )}
    >
      <Icon
        aria-hidden="true"
        className={cn('shrink-0', sub ? 'size-4' : 'size-5')}
        strokeWidth={1.75}
      />
      <span className="rail-label">{text}</span>
    </RailAnchor>
  )
}
