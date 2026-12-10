import { lazy, Suspense, type ReactNode } from 'react'
import {
  createBrowserRouter,
  Navigate,
  RouterProvider,
  type RouteObject,
} from 'react-router-dom'

import { Spinner } from '@/design-system'
import { AppShell } from '@/layouts/app-shell/app-shell'
import { AI_HUB_ENTRY_PERMISSIONS } from '@/layouts/app-shell/navigation'
import { RequireAuth, RequirePermission } from '@/modules/auth'
import { HomePage } from '@/modules/home/home-page'
import { LoginPage } from '@/pages/login-page/login-page'
import { NotFoundPage } from '@/pages/not-found-page/not-found-page'

import { RouteErrorBoundary } from './route-error-boundary'

function RouteLoading() {
  return (
    <div className="vx-route-loading" role="status" aria-label="正在加载页面">
      <Spinner size="md" showLabel label="正在加载页面" />
    </div>
  )
}

const AiHubLayout = lazy(() =>
  import('@/modules/ai-hub/components/ai-hub-layout').then((module) => ({
    default: module.AiHubLayout,
  })),
)
const AiHubWorkspacePage = lazy(() =>
  import('@/modules/ai-hub/ai-hub-workspace-page').then((module) => ({
    default: module.AiHubWorkspacePage,
  })),
)
const MyWorkspacesPage = lazy(() =>
  import('@/modules/ai-hub/builder/my-workspaces-page').then((module) => ({
    default: module.MyWorkspacesPage,
  })),
)
const NewWorkspacePage = lazy(() =>
  import('@/modules/ai-hub/builder/new-workspace-page').then((module) => ({
    default: module.NewWorkspacePage,
  })),
)
const BuilderStudioPage = lazy(() =>
  import('@/modules/ai-hub/builder/builder-studio-page').then((module) => ({
    default: module.BuilderStudioPage,
  })),
)
const AccessWorkspacePage = lazy(() =>
  import('@/modules/access/access-workspace-page').then((module) => ({
    default: module.AccessWorkspacePage,
  })),
)
const AccessSettingsRedirect = lazy(() =>
  import('@/modules/access/access-workspace-page').then((module) => ({
    default: module.AccessSettingsRedirect,
  })),
)
const AccountRecoveryPage = lazy(() =>
  import('@/pages/account-recovery/account-recovery-page').then((module) => ({
    default: module.AccountRecoveryPage,
  })),
)
const AccountSettingsPage = lazy(() =>
  import('@/modules/account/account-settings-page').then((module) => ({
    default: module.AccountSettingsPage,
  })),
)
const SystemConsoleLayout = lazy(() =>
  import('@/modules/platform/system-console-layout').then((module) => ({
    default: module.SystemConsoleLayout,
  })),
)
const HealthPage = lazy(() =>
  import('@/modules/platform/health-page').then((module) => ({
    default: module.HealthPage,
  })),
)
const GeneralConfigSection = lazy(() =>
  import('@/modules/platform/config-section').then((module) => ({
    default: module.GeneralConfigSection,
  })),
)
const SecurityConfigSection = lazy(() =>
  import('@/modules/platform/config-section').then((module) => ({
    default: module.SecurityConfigSection,
  })),
)
const AuditPage = lazy(() =>
  import('@/modules/platform/audit-page').then((module) => ({
    default: module.AuditPage,
  })),
)
const TasksPage = lazy(() =>
  import('@/modules/platform/tasks-page').then((module) => ({
    default: module.TasksPage,
  })),
)
const SchedulePage = lazy(() =>
  import('@/modules/platform/schedule-page').then((module) => ({
    default: module.SchedulePage,
  })),
)
const AboutPage = lazy(() =>
  import('@/modules/platform/about-page').then((module) => ({
    default: module.AboutPage,
  })),
)

function page(node: ReactNode) {
  return <Suspense fallback={<RouteLoading />}>{node}</Suspense>
}

function designPlaygroundRoutes(): RouteObject[] {
  if (!import.meta.env.DEV) return []

  const DesignPlaygroundPage = lazy(async () => {
    const module =
      await import('@/pages/design-playground/design-playground-page')
    return { default: module.DesignPlaygroundPage }
  })

  return [
    {
      path: '/design',
      element: page(<DesignPlaygroundPage />),
      errorElement: <RouteErrorBoundary />,
    },
  ]
}

export const routes: RouteObject[] = [
  {
    path: '/',
    element: <Navigate to="/app" replace />,
  },
  {
    path: '/login',
    element: <LoginPage />,
    errorElement: <RouteErrorBoundary />,
  },
  {
    path: '/recover',
    element: page(<AccountRecoveryPage />),
    errorElement: <RouteErrorBoundary />,
  },
  {
    path: '/app',
    element: (
      <RequireAuth>
        <AppShell />
      </RequireAuth>
    ),
    errorElement: <RouteErrorBoundary />,
    children: [
      { index: true, element: <HomePage /> },
      {
        path: 'ai',
        element: (
          <RequirePermission permissions={[...AI_HUB_ENTRY_PERMISSIONS]}>
            {page(<AiHubLayout />)}
          </RequirePermission>
        ),
        errorElement: <RouteErrorBoundary />,
        children: [
          {
            index: true,
            element: page(<AiHubWorkspacePage />),
            errorElement: <RouteErrorBoundary />,
          },
          {
            path: 'workspaces',
            element: (
              <RequirePermission permission="ai:builder:use">
                {page(<MyWorkspacesPage />)}
              </RequirePermission>
            ),
            errorElement: <RouteErrorBoundary />,
          },
          {
            path: 'workspaces/new',
            element: (
              <RequirePermission permission="ai:builder:use">
                {page(<NewWorkspacePage />)}
              </RequirePermission>
            ),
            errorElement: <RouteErrorBoundary />,
          },
          {
            path: 'workspaces/:workspaceId',
            element: (
              <RequirePermission permission="ai:builder:use">
                {page(<BuilderStudioPage />)}
              </RequirePermission>
            ),
            errorElement: <RouteErrorBoundary />,
          },
        ],
      },
      { path: 'account', element: page(<AccountSettingsPage />) },
      {
        path: 'platform',
        element: page(<SystemConsoleLayout />),
        children: [
          { index: true, element: <Navigate to="health" replace /> },
          {
            path: 'general',
            element: (
              <RequirePermission permission="config:read">
                {page(<GeneralConfigSection />)}
              </RequirePermission>
            ),
          },
          {
            path: 'security',
            element: (
              <RequirePermission permission="config:read">
                {page(<SecurityConfigSection />)}
              </RequirePermission>
            ),
          },
          {
            path: 'audit',
            element: (
              <RequirePermission permission="audit:read">
                {page(<AuditPage />)}
              </RequirePermission>
            ),
          },
          {
            path: 'tasks',
            element: (
              <RequirePermission permission="task:read">
                {page(<TasksPage />)}
              </RequirePermission>
            ),
          },
          {
            path: 'schedule',
            element: (
              <RequirePermission permission="task:read">
                {page(<SchedulePage />)}
              </RequirePermission>
            ),
          },
          {
            path: 'health',
            element: (
              <RequirePermission permission="system:read">
                {page(<HealthPage />)}
              </RequirePermission>
            ),
          },
          {
            path: 'about',
            element: (
              <RequirePermission permission="system:read">
                {page(<AboutPage />)}
              </RequirePermission>
            ),
          },
        ],
      },
      {
        path: 'settings',
        element: page(<AccessSettingsRedirect />),
        errorElement: <RouteErrorBoundary />,
      },
      {
        path: 'settings/users',
        element: (
          <RequirePermission permission="user:read">
            {page(<AccessWorkspacePage key="access-users" view="users" />)}
          </RequirePermission>
        ),
        errorElement: <RouteErrorBoundary />,
      },
      {
        path: 'settings/roles',
        element: (
          <RequirePermission permission="role:read">
            {page(<AccessWorkspacePage key="access-roles" view="roles" />)}
          </RequirePermission>
        ),
        errorElement: <RouteErrorBoundary />,
      },
      {
        path: 'settings/permissions',
        element: (
          <RequirePermission permission="permission:read">
            {page(
              <AccessWorkspacePage
                key="access-permissions"
                view="permissions"
              />,
            )}
          </RequirePermission>
        ),
        errorElement: <RouteErrorBoundary />,
      },
    ],
  },
  ...designPlaygroundRoutes(),
  {
    path: '*',
    element: <NotFoundPage />,
    errorElement: <RouteErrorBoundary />,
  },
]

export const router = createBrowserRouter(routes)

export function AppRouter() {
  return <RouterProvider router={router} />
}
