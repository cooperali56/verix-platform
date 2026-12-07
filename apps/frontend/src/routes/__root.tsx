import {
  createRootRouteWithContext,
  Link,
  Outlet,
  redirect,
  useNavigate,
  useRouter,
  useRouterState,
  type ErrorComponentProps,
} from '@tanstack/react-router'
import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'

import { Button } from '@/components/ui/button'
import { EmptyState, ErrorState } from '@/components/ui/feedback'
import {
  ensureSession,
  SignOutMenuItem,
  syncPrincipal,
  useSession,
} from '@/features/auth'
import { useProjectLocation } from '@/features/projects'
import { GlobalAppShell, type WorkspacePage } from '@/features/workbench'

type RouterContext = {
  workspacePages: readonly WorkspacePage[]
  workspaceReturnPath: (path: string) => string | undefined
}

function NotFound() {
  const { t } = useTranslation()
  return (
    <div className="page">
      <EmptyState title={t('notFound')} description={t('notFoundDescription')}>
        <Button asChild variant="outline">
          <Link to="/">{t('returnOverview')}</Link>
        </Button>
      </EmptyState>
    </div>
  )
}

function RouteError({ reset }: ErrorComponentProps) {
  const { t } = useTranslation()
  const router = useRouter()
  return (
    <div className="page">
      <ErrorState>
        <Button
          size="sm"
          variant="outline"
          onClick={() => {
            reset()
            void router.invalidate()
          }}
        >
          {t('retry')}
        </Button>
      </ErrorState>
    </div>
  )
}

function RootLayout() {
  const { workspacePages, workspaceReturnPath } = Route.useRouteContext()
  const session = useSession((state) => state.session)
  const generation = useSession((state) => state.generation)
  const pathname = useRouterState({
    select: (state) => state.location.pathname,
  })
  const href = useRouterState({ select: (state) => state.location.href })
  const navigate = useNavigate()
  const projectId = useRouterState({
    select: (state) =>
      state.matches.find((match) => match.routeId === '/projects/$projectId')
        ?.params.projectId,
  })
  const project = useProjectLocation(projectId)
  const login = pathname === '/login' || pathname === '/recover'

  useEffect(() => {
    if (login || session.kind !== 'anonymous') return
    void navigate({
      to: '/login',
      search: {
        next: session.expired ? workspaceReturnPath(href) : undefined,
      },
      replace: true,
    })
  }, [href, login, navigate, session, workspaceReturnPath])

  useEffect(() => {
    if (login) return
    const refresh = () => {
      void syncPrincipal().catch(() => undefined)
    }
    window.addEventListener('focus', refresh)
    return () => window.removeEventListener('focus', refresh)
  }, [login])

  if (login) return <Outlet />
  return session.kind === 'authenticated' ? (
    <GlobalAppShell
      pages={workspacePages}
      project={project}
      key={generation}
      sessionAction={<SignOutMenuItem />}
    />
  ) : null
}

export const Route = createRootRouteWithContext<RouterContext>()({
  beforeLoad: async ({ location, preload, context }) => {
    if (preload) return
    if (location.pathname === '/login' || location.pathname === '/recover')
      return
    const session = await ensureSession()
    if (session.kind !== 'authenticated')
      throw redirect({
        to: '/login',
        search: { next: context.workspaceReturnPath(location.href) },
        replace: true,
      })
  },
  component: RootLayout,
  notFoundComponent: NotFound,
  errorComponent: RouteError,
})
