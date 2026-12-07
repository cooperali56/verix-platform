import { useTranslation } from 'react-i18next'
import { Link, Outlet, useRouterState } from '@tanstack/react-router'
import {
  PanelLeft,
  Search,
  Settings,
  Sparkles,
  UserRound,
  X,
} from 'lucide-react'
import { type ReactNode, useEffect, useRef, useState } from 'react'
import { useHotkeys } from 'react-hotkeys-hook'
import {
  Group,
  Panel,
  Separator as ResizeSeparator,
} from 'react-resizable-panels'

import { VerixMark } from '@/components/ui/verix-mark'
import { can, usePermissions, useSession } from '@/features/auth'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@/components/ui/dialog'
import { useLayoutBreakpoint } from '@/hooks/use-media-query'

import { LanguageMenuOptions } from '@/components/ui/language-menu'
import { CommandPalette } from './command-palette'
import { PlatformManagementLayout } from '@/design-system/platform-management-layout'
import type { ProjectLocation, WorkspacePage } from './navigation'
import { NavigationRail } from './sidebar'
import { useWorkspaceStore } from './store'
import { recordVisit } from './recent-visits'
import { ThemeMenuOptions } from '@/components/ui/theme-menu'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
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

export function GlobalAppShell({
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
  const schedules = useRouterState({
    select: (state) => state.location.search.view === 'schedules',
  })
  const userId = useSession((state) =>
    state.session.kind === 'authenticated' ? state.session.user.id : undefined,
  )
  const page = pages.find((entry) => entry.routeId === routeId)
  const platformPage = page?.group === 'platform' ? page : undefined
  const showBreadcrumb =
    routeId !== '/' &&
    !routeId?.startsWith('/identity/') &&
    !routeId?.startsWith('/platform/') &&
    !routeId?.startsWith('/account/')
  const inProject = routeId?.startsWith('/projects/$projectId')
  const permissions = usePermissions()
  const allowedPages = pages.filter((entry) =>
    can(permissions, entry.permission),
  )
  const activePlatform = platformPage && allowedPages.includes(platformPage)
  useEffect(() => {
    if (
      userId &&
      page &&
      page.path !== '/' &&
      can(permissions, page.permission) &&
      (page.scope === 'global' || project)
    )
      recordVisit(
        userId,
        page.routeId,
        page.scope === 'project' ? project?.id : undefined,
        page.path === '/platform/tasks' && schedules,
      )
  }, [page, permissions, project, schedules, userId])

  const visiblePages = allowedPages.filter(
    (entry) => entry.scope === 'global' || project,
  )
  const copilotOpen = useWorkspaceStore((state) => state.copilotOpen)
  const setCopilotOpen = useWorkspaceStore((state) => state.setCopilotOpen)
  const layout = useWorkspaceStore((state) => state.layout)
  const setLayout = useWorkspaceStore((state) => state.setLayout)
  const setPaletteOpen = useWorkspaceStore((state) => state.setPaletteOpen)
  const wide = useLayoutBreakpoint('panel')
  const desktopRail = useLayoutBreakpoint('rail')
  const [navigationOpen, setNavigationOpen] = useState(false)
  const [mobileCopilotOpen, setMobileCopilotOpen] = useState(false)
  const headerSearch = useRef<HTMLButtonElement>(null)
  const mobileNavigationTrigger = useRef<HTMLButtonElement>(null)
  const railCollapsed = useWorkspaceStore((state) => state.railCollapsed)
  const toggleRail = useWorkspaceStore((state) => state.toggleRail)
  const copilotTrigger = useRef<HTMLButtonElement>(null)

  useHotkeys('ctrl+k,meta+k', () => setPaletteOpen(true), {
    preventDefault: true,
    enableOnFormTags: true,
  })
  const toggleNavigation = () => {
    if (desktopRail) toggleRail()
    else setNavigationOpen((open) => !open)
  }
  useHotkeys('ctrl+b,meta+b', toggleNavigation, { preventDefault: true })

  const compact = desktopRail && railCollapsed
  const dialogCopilot =
    activePlatform || routeId === '/' || routeId === '/frontend-assets' || !wide
  const showCopilot = !dialogCopilot && copilotOpen
  const platformTitle =
    schedules && page?.path === '/platform/tasks'
      ? 'systemMaintenance'
      : page?.path === '/identity/roles'
        ? 'roleManagement'
        : page?.label
  const platformDescription =
    page?.path === '/platform/tasks' && schedules
      ? 'maintenance'
      : platformDescriptions[page?.path ?? '']

  const sidebar = (
    <NavigationRail
      pages={visiblePages}
      project={project}
      routeId={routeId}
      schedules={schedules}
      collapsed={compact}
      onToggleCollapsed={toggleNavigation}
      onOpenPalette={() => setPaletteOpen(true)}
    />
  )
  return (
    <div
      className="workbench orbit-shell text-foreground"
      data-desktop-rail={desktopRail || undefined}
      data-collapsed={compact || undefined}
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
          {!desktopRail && (
            <Button
              variant="ghost"
              size="icon"
              aria-label={t('workspace')}
              ref={mobileNavigationTrigger}
              aria-haspopup="dialog"
              aria-expanded={navigationOpen}
              onClick={toggleNavigation}
            >
              <PanelLeft aria-hidden="true" />
            </Button>
          )}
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
        </div>
        <div className="toolbar-actions">
          <Button
            variant="outline"
            className="orbit-header-search"
            aria-label={t('search')}
            aria-keyshortcuts="Control+K Meta+K"
            ref={headerSearch}
            onClick={() => setPaletteOpen(true)}
          >
            <Search aria-hidden="true" />
            <span>{t('search')}</span>
          </Button>
          <Button
            variant="outline"
            size="icon"
            title={t('copilot')}
            ref={copilotTrigger}
            aria-label={t('copilot')}
            aria-expanded={dialogCopilot ? mobileCopilotOpen : copilotOpen}
            onClick={() => {
              if (dialogCopilot) setMobileCopilotOpen(!mobileCopilotOpen)
              else setCopilotOpen(!copilotOpen)
            }}
          >
            <Sparkles aria-hidden="true" />
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="outline"
                size="icon"
                aria-label={t('profile')}
                title={t('profile')}
              >
                <UserRound aria-hidden="true" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" aria-label={t('profile')}>
              <DropdownMenuItem asChild>
                <Link to="/account/profile">
                  <UserRound aria-hidden="true" />
                  {t('profile')}
                </Link>
              </DropdownMenuItem>
              <DropdownMenuItem asChild>
                <Link to="/account/preferences">
                  <Settings aria-hidden="true" />
                  {t('settings')}
                </Link>
              </DropdownMenuItem>
              <DropdownMenuSub>
                <DropdownMenuSubTrigger>
                  {t('common:theme')}
                </DropdownMenuSubTrigger>
                <DropdownMenuSubContent>
                  <ThemeMenuOptions />
                </DropdownMenuSubContent>
              </DropdownMenuSub>
              <DropdownMenuSub>
                <DropdownMenuSubTrigger>
                  {t('common:language')}
                </DropdownMenuSubTrigger>
                <DropdownMenuSubContent>
                  <LanguageMenuOptions />
                </DropdownMenuSubContent>
              </DropdownMenuSub>
              {sessionAction}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </header>
      {desktopRail ? (
        <aside
          className="orbit-global-rail flex min-h-0 flex-col border-e bg-sidebar"
          aria-label={t('sidebar')}
        >
          {sidebar}
        </aside>
      ) : (
        <Dialog open={navigationOpen} onOpenChange={setNavigationOpen}>
          <DialogContent
            placement="inline-end"
            onCloseAutoFocus={(event) => {
              event.preventDefault()
              mobileNavigationTrigger.current?.focus()
            }}
            className="orbit-mobile-rail start-0 end-auto w-[min(17rem,88vw)] content-stretch grid-rows-[auto_minmax(0,1fr)] border-e p-0"
            onClickCapture={(event) => {
              if (
                event.button === 0 &&
                !event.metaKey &&
                !event.ctrlKey &&
                !event.shiftKey &&
                !event.altKey &&
                event.target instanceof Element &&
                event.target.closest('a')
              )
                setNavigationOpen(false)
            }}
          >
            <DialogTitle className="px-4 py-4">{t('workspace')}</DialogTitle>
            <DialogDescription className="sr-only">
              {t('sidebar')}
            </DialogDescription>
            {sidebar}
          </DialogContent>
        </Dialog>
      )}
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
                {showBreadcrumb && (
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
                {activePlatform && platformTitle ? (
                  <PlatformManagementLayout
                    title={t(platformTitle)}
                    description={
                      platformDescription
                        ? t(`platformDescriptions.${platformDescription}`)
                        : undefined
                    }
                  >
                    <Outlet />
                  </PlatformManagementLayout>
                ) : (
                  <Outlet />
                )}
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
        </div>
      </section>
      <CommandPalette
        searchButton={headerSearch}
        onToggleRail={toggleNavigation}
        pages={visiblePages}
        project={project}
      />
      {dialogCopilot && (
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

const platformDescriptions: Record<
  string,
  keyof typeof import('@/i18n/workbench/zh-CN.json').platformDescriptions
> = {
  '/identity/users': 'users',
  '/identity/roles': 'roles',
  '/identity/permissions': 'matrix',
  '/platform/monitoring': 'monitoring',
  '/platform/tasks': 'tasks',
  '/platform/audit': 'audit',
  '/platform/settings': 'settings',
}
