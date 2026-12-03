import { useTranslation } from 'react-i18next'
import {
  createLink,
  Link,
  Outlet,
  useRouterState,
} from '@tanstack/react-router'
import {
  ChevronDown,
  Command,
  House,
  PanelLeft,
  Search,
  Sparkles,
  X,
} from 'lucide-react'
import { type ComponentProps, type ReactNode, useRef, useState } from 'react'
import { useHotkeys } from 'react-hotkeys-hook'
import {
  Group,
  Panel,
  Separator as ResizeSeparator,
} from 'react-resizable-panels'

import { VerixMark } from '@/components/ui/verix-mark'
import { can, usePermissions } from '@/features/auth'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@/components/ui/dialog'
import { useLayoutBreakpoint } from '@/hooks/use-media-query'
import { cn } from '@/lib/utils'

import { LanguageMenu } from '@/components/ui/language-menu'
import { CommandPalette } from './command-palette'
import { PlatformPageTabs } from './platform-page-tabs'
import {
  navigationGroups,
  type ProjectLocation,
  type WorkspacePage,
} from './navigation'
import { useWorkspaceStore } from './store'
import { ThemeMenu } from '@/components/ui/theme-menu'
import './orbit.css'

function CopilotNotice() {
  const { t } = useTranslation('workbench')
  return (
    <div className="copilot-notice flex min-h-0 flex-1 flex-col items-center justify-center text-center">
      <div className="copilot-emblem orbit-copilot-emblem grid place-items-center">
        <Sparkles aria-hidden="true" className="size-9" strokeWidth={1.75} />
      </div>
      <div className="grid gap-3">
        <p className="section-title">{t('copilotDisconnected')}</p>
        <p className="mx-auto max-w-72 text-sm text-muted-foreground">
          {t('copilotReserved')}
        </p>
      </div>
    </div>
  )
}

export function WorkbenchShell({
  sessionAction,
  pages,
  project,
}: {
  sessionAction: ReactNode
  pages: readonly WorkspacePage[]
  project?: ProjectLocation
}) {
  const { t } = useTranslation(['workbench', 'common'])
  const routeId = useRouterState({
    select: (state) => state.matches.at(-1)?.routeId,
  })
  const currentHash = useRouterState({ select: (state) => state.location.hash })
  const page = pages.find((entry) => entry.routeId === routeId)
  const inProject = routeId?.startsWith('/projects/$projectId')
  const permissions = usePermissions()
  const allowedPages = pages.filter((entry) =>
    can(permissions, entry.permission),
  )
  const visiblePages = allowedPages.filter(
    (entry) => entry.scope === 'global' || project,
  )
  const sidebarItems = visiblePages
    .flatMap((entry) => {
      const items: SidebarItem[] = (entry.sidebarLinks ?? [])
        .filter((link) => can(permissions, link.permission))
        .map((link) => ({ ...entry, ...link }))
      if (entry.sidebarLabel !== false) {
        items.push({ ...entry, label: entry.sidebarLabel ?? entry.label })
      }
      return items
    })
    .sort((first, second) => first.order - second.order)
  const currentSidebarItem =
    sidebarItems.find(
      (item) => item.routeId === routeId && item.hash === currentHash,
    ) ?? sidebarItems.find((item) => item.routeId === routeId && !item.hash)
  const groupedSidebarItems = sidebarItems.filter(
    (item, index) =>
      !item.sidebarGroup ||
      sidebarItems.findIndex(
        (candidate) => candidate.sidebarGroup === item.sidebarGroup,
      ) === index,
  )
  const accountItems = sidebarItems.filter((item) => item.group === 'account')
  const railCollapsed = useWorkspaceStore((state) => state.railCollapsed)
  const toggleRail = useWorkspaceStore((state) => state.toggleRail)
  const copilotOpen = useWorkspaceStore((state) => state.copilotOpen)
  const setCopilotOpen = useWorkspaceStore((state) => state.setCopilotOpen)
  const layout = useWorkspaceStore((state) => state.layout)
  const setLayout = useWorkspaceStore((state) => state.setLayout)
  const setPaletteOpen = useWorkspaceStore((state) => state.setPaletteOpen)
  const wide = useLayoutBreakpoint('panel')
  const canExpandRail = useLayoutBreakpoint('rail')
  const [overviewRailOpen, setOverviewRailOpen] = useState(false)
  const [mobileCopilotOpen, setMobileCopilotOpen] = useState(false)
  const search = useRef<HTMLButtonElement>(null)
  const copilotTrigger = useRef<HTMLButtonElement>(null)

  useHotkeys('ctrl+k,meta+k', () => setPaletteOpen(true), {
    preventDefault: true,
    enableOnFormTags: true,
  })
  useHotkeys('ctrl+b,meta+b', toggleRail, {
    preventDefault: true,
    enabled: canExpandRail,
  })

  const capsulePages = [
    '/',
    '/projects/',
    '/frontend-assets',
    '/system-monitoring',
    '/users',
  ].flatMap((id) => allowedPages.filter((entry) => entry.routeId === id))
  const dockPages = ['/frontend-assets', '/settings'].flatMap((id) =>
    allowedPages.filter((entry) => entry.routeId === id),
  )
  const overview = routeId === '/'
  const immersive = overview || routeId === '/frontend-assets'
  const dockCopilot = immersive || !wide
  const showCopilot = !dockCopilot && copilotOpen
  return (
    <div
      className="workbench orbit-shell text-foreground"
      data-immersive={immersive}
      data-overview-rail={overviewRailOpen}
      data-collapsed={!canExpandRail || railCollapsed}
    >
      <a
        className="skip-link rounded-md bg-primary px-4 py-2 text-primary-foreground"
        href="#workspace-content"
        tabIndex={0}
      >
        {t('skip')}
      </a>
      <header className="workspace-header orbit-header">
        <div className="orbit-header-brand">
          <Link
            to="/"
            className="orbit-brand"
            aria-label={`${t('common:brand')}. ${t('orbitBrand')} · ${t('workbench')}`}
          >
            <VerixMark className="verix-mark" />
            <span>
              <strong>
                {t('common:brand')}
                <i aria-hidden="true">.</i>
              </strong>
              <small>{t('orbitBrand')}</small>
            </span>
          </Link>
          {immersive && (
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label={t('workspace')}
              aria-expanded={overviewRailOpen}
              aria-controls="workspace-navigation"
              onClick={() => setOverviewRailOpen(!overviewRailOpen)}
            >
              <PanelLeft aria-hidden="true" />
            </Button>
          )}
        </div>
        <nav className="orbit-capsule" aria-label={t('primaryNavigation')}>
          {capsulePages.map(({ routeId: id, path, label, icon: Icon }) => (
            <SidebarAnchor
              key={id}
              to={path}
              current={
                id === routeId || (id === '/projects/' && inProject)
                  ? 'page'
                  : undefined
              }
              title={t(label)}
              aria-label={t(label)}
            >
              <Icon aria-hidden="true" />
              <span>{t(label)}</span>
            </SidebarAnchor>
          ))}
        </nav>
        <div className="toolbar-actions">
          <Button
            variant="outline"
            className="orbit-header-search"
            ref={search}
            aria-label={t('search')}
            aria-keyshortcuts="Control+K Meta+K"
            onClick={() => setPaletteOpen(true)}
          >
            <Search aria-hidden="true" />
            <span>{t('search')}</span>
          </Button>
          <ThemeMenu />
          <LanguageMenu />
          {sessionAction}
        </div>
      </header>
      <aside
        className="flex min-h-0 flex-col border-r bg-sidebar"
        aria-label={t('sidebar')}
      >
        <div className="rail-header">
          {canExpandRail && (
            <Button
              size="icon-sm"
              variant="ghost"
              aria-label={t(
                railCollapsed ? 'expandSidebar' : 'collapseSidebar',
              )}
              title={t(railCollapsed ? 'expandSidebar' : 'collapseSidebar')}
              aria-expanded={!railCollapsed}
              aria-controls="workspace-navigation"
              onClick={toggleRail}
            >
              <PanelLeft aria-hidden="true" />
            </Button>
          )}
        </div>
        <nav
          id="workspace-navigation"
          className="rail-nav"
          aria-label={t('workspace')}
        >
          <div className="rail-scroll">
            {navigationGroups.map((group) => {
              const items = groupedSidebarItems.filter(
                (item) => item.group === group.id,
              )
              if (!items.length) return null
              return (
                <NavigationSection
                  key={group.id}
                  group={group}
                  items={items}
                  current={currentSidebarItem}
                  project={project}
                  compact={!canExpandRail || railCollapsed}
                />
              )
            })}
          </div>
          {accountItems.length > 0 && (
            <div className="rail-account">
              {accountItems.map((item) => (
                <SidebarLink
                  key={item.routeId}
                  item={item}
                  selected={item === currentSidebarItem}
                />
              ))}
            </div>
          )}
        </nav>
      </aside>

      <section className="workspace">
        <div className="workspace-body">
          <Group
            orientation="horizontal"
            defaultLayout={showCopilot ? layout : undefined}
            onLayoutChanged={(sizes, meta) => {
              if (meta.isUserInteraction && sizes.copilot !== undefined)
                setLayout(sizes)
            }}
          >
            <Panel id="workspace" minSize={showCopilot ? '35rem' : undefined}>
              <main
                className="workspace-main"
                id="workspace-content"
                tabIndex={-1}
              >
                {!overview && (
                  <nav
                    aria-label={t('breadcrumb')}
                    className="orbit-breadcrumb flex min-w-0 items-center gap-2.5 text-sm"
                  >
                    <Link
                      to="/"
                      className="toolbar-label rounded text-muted-foreground hover:text-foreground"
                    >
                      {t('workbench')}
                    </Link>
                    <span
                      aria-hidden="true"
                      className="toolbar-label text-muted-foreground"
                    >
                      /
                    </span>
                    <span
                      className="workspace-location font-semibold"
                      aria-current="page"
                    >
                      {project
                        ? project.name
                        : inProject
                          ? t('projectSpace')
                          : page
                            ? t(page.label)
                            : t('common:notFound')}
                    </span>
                  </nav>
                )}
                <PlatformPageTabs>
                  <Outlet />
                </PlatformPageTabs>
              </main>
            </Panel>
            {showCopilot && (
              <>
                <ResizeSeparator
                  className="resize-handle"
                  aria-label={t('resizeCopilot')}
                />
                <Panel
                  id="copilot"
                  defaultSize="19rem"
                  minSize="15rem"
                  maxSize="26rem"
                  groupResizeBehavior="preserve-pixel-size"
                >
                  <aside
                    className="copilot-panel flex h-full flex-col bg-card"
                    aria-labelledby="copilot-title"
                  >
                    <div className="copilot-header flex items-center justify-between gap-2 border-b">
                      <h2 id="copilot-title" className="section-title">
                        {t('copilotTitle')}
                      </h2>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label={t('closeCopilot')}
                        onClick={() => {
                          setCopilotOpen(false)
                          copilotTrigger.current?.focus()
                        }}
                      >
                        <X aria-hidden="true" />
                      </Button>
                    </div>
                    <CopilotNotice />
                  </aside>
                </Panel>
              </>
            )}
          </Group>
          <nav className="orbit-command-dock" aria-label={t('commandDock')}>
            <Button
              variant="ghost"
              className="orbit-dock-search"
              aria-label={t('palette')}
              onClick={() => setPaletteOpen(true)}
            >
              <Command aria-hidden="true" />
              <span>{t('palette')}</span>
            </Button>
            <Button asChild variant="ghost" size="icon" title={t('workbench')}>
              <Link to="/" aria-label={t('workbench')}>
                <House aria-hidden="true" />
              </Link>
            </Button>
            <Button
              variant="ghost"
              className="orbit-dock-copilot"
              ref={copilotTrigger}
              aria-label={t('copilot')}
              aria-expanded={dockCopilot ? mobileCopilotOpen : copilotOpen}
              onClick={() => {
                if (!dockCopilot) setCopilotOpen(!copilotOpen)
                else setMobileCopilotOpen(!mobileCopilotOpen)
              }}
            >
              <Sparkles aria-hidden="true" />
              <span>{t('copilot')}</span>
            </Button>
            <span className="orbit-dock-divider" aria-hidden="true" />
            {dockPages.map(({ routeId: id, path, label, icon: Icon }) => (
              <Button
                key={id}
                asChild
                variant="ghost"
                size="icon"
                title={t(label)}
              >
                <Link to={path} aria-label={t(label)}>
                  <Icon aria-hidden="true" />
                </Link>
              </Button>
            ))}
          </nav>
        </div>
      </section>
      <CommandPalette
        searchButton={search}
        canExpandRail={canExpandRail}
        pages={visiblePages}
        project={project}
      />
      {dockCopilot && (
        <Dialog open={mobileCopilotOpen} onOpenChange={setMobileCopilotOpen}>
          <DialogContent
            onCloseAutoFocus={(event) => {
              event.preventDefault()
              copilotTrigger.current?.focus()
            }}
          >
            <DialogTitle>{t('copilotTitle')}</DialogTitle>
            <DialogDescription className="sr-only">
              {t('copilotDescription')}
            </DialogDescription>
            <CopilotNotice />
          </DialogContent>
        </Dialog>
      )}
    </div>
  )
}

type SidebarItem = WorkspacePage & { hash?: string }

function NavigationSection({
  group,
  items,
  current,
  project,
  compact,
}: {
  group: (typeof navigationGroups)[number]
  items: readonly SidebarItem[]
  current?: SidebarItem
  project?: ProjectLocation
  compact: boolean
}) {
  const { t } = useTranslation('workbench')
  const [open, setOpen] = useState(true)
  return (
    <details
      className="rail-section"
      data-group={group.id}
      open={compact || open}
    >
      <summary
        className="rail-label rail-section-title rounded-sm text-xs font-medium text-muted-foreground"
        onClick={(event) => {
          event.preventDefault()
          setOpen(!open)
        }}
      >
        <span>{t(group.label)}</span>
        <ChevronDown
          aria-hidden="true"
          className="rail-section-chevron size-3.5 shrink-0"
        />
      </summary>
      <div className="rail-section-links">
        {items.map((item) => (
          <SidebarLink
            key={item.hash ? `${item.routeId}#${item.hash}` : item.routeId}
            item={item}
            project={project}
            selected={
              item === current ||
              Boolean(
                item.sidebarGroup &&
                item.sidebarGroup === current?.sidebarGroup,
              )
            }
          />
        ))}
      </div>
    </details>
  )
}

const SidebarAnchor = createLink(function SidebarAnchor({
  current,
  children,
  ...props
}: ComponentProps<'a'> & { current?: 'location' | 'page' }) {
  return (
    <a {...props} aria-current={current}>
      {children}
    </a>
  )
})

function SidebarLink({
  item,
  project,
  selected,
}: {
  item: SidebarItem
  project?: ProjectLocation
  selected: boolean
}) {
  const { t } = useTranslation('workbench')
  const { path, label, icon: Icon, scope, hash } = item
  return (
    <SidebarAnchor
      to={path}
      hash={hash}
      params={scope === 'project' && project ? { projectId: project.id } : {}}
      aria-label={t(item.sidebarGroup ?? label)}
      current={selected ? 'page' : undefined}
      activeOptions={{ exact: true, includeHash: true }}
      title={t(item.sidebarGroup ?? label)}
      className={cn(
        'rail-item rounded-md border-l-3 border-transparent text-sm font-medium hover:bg-muted',
        selected && 'border-brand bg-selected text-primary',
        scope === 'project' && 'rail-project-item',
      )}
    >
      <Icon aria-hidden="true" className="size-5 shrink-0" strokeWidth={1.75} />
      <span className="rail-label">{t(item.sidebarGroup ?? label)}</span>
    </SidebarAnchor>
  )
}
