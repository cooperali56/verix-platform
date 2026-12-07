import { lazy, Suspense, type ReactNode } from 'react'
import {
  createBrowserRouter,
  Navigate,
  RouterProvider,
  type RouteObject,
} from 'react-router-dom'

import { Spinner } from '@/design-system'
import { AppShell } from '@/layouts/app-shell/app-shell'
import { ModuleLayout } from '@/layouts/app-shell/module-layout'
import { RequireAuth, RequirePermission } from '@/modules/auth'
import { HomePage } from '@/modules/home/home-page'
import { AccountSettingsPage } from '@/modules/account/account-settings-page'
import { PermissionsPage } from '@/modules/permissions/permissions-page'
import { AboutPage } from '@/modules/platform/about-page'
import { AuditPage } from '@/modules/platform/audit-page'
import {
  GeneralConfigSection,
  SecurityConfigSection,
} from '@/modules/platform/config-section'
import { HealthPage } from '@/modules/platform/health-page'
import { PlatformLayout } from '@/modules/platform/platform-layout'
import { SchedulePage } from '@/modules/platform/schedule-page'
import { TasksPage } from '@/modules/platform/tasks-page'
import { RolesPage } from '@/modules/roles/roles-page'
import { UserManagementPage } from '@/modules/users/user-management-page'
import { AccountRecoveryPage } from '@/pages/account-recovery/account-recovery-page'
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
      element: (
        <Suspense fallback={<RouteLoading />}>
          <DesignPlaygroundPage />
        </Suspense>
      ) as ReactNode,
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
    element: <AccountRecoveryPage />,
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
      { path: 'account', element: <AccountSettingsPage /> },
      {
        path: 'platform',
        element: <PlatformLayout />,
        children: [
          { index: true, element: <Navigate to="general" replace /> },
          {
            path: 'general',
            element: (
              <RequirePermission permission="config:read">
                <GeneralConfigSection />
              </RequirePermission>
            ),
          },
          {
            path: 'security',
            element: (
              <RequirePermission permission="config:read">
                <SecurityConfigSection />
              </RequirePermission>
            ),
          },
          {
            path: 'audit',
            element: (
              <RequirePermission permission="audit:read">
                <AuditPage />
              </RequirePermission>
            ),
          },
          {
            path: 'tasks',
            element: (
              <RequirePermission permission="task:read">
                <TasksPage />
              </RequirePermission>
            ),
          },
          {
            path: 'schedule',
            element: (
              <RequirePermission permission="task:read">
                <SchedulePage />
              </RequirePermission>
            ),
          },
          {
            path: 'health',
            element: (
              <RequirePermission permission="system:read">
                <HealthPage />
              </RequirePermission>
            ),
          },
          {
            path: 'about',
            element: (
              <RequirePermission permission="system:read">
                <AboutPage />
              </RequirePermission>
            ),
          },
        ],
      },
      {
        path: 'settings',
        element: <ModuleLayout moduleId="settings" />,
        children: [
          { index: true, element: <Navigate to="users" replace /> },
          {
            path: 'users',
            element: (
              <RequirePermission permission="user:read">
                <UserManagementPage />
              </RequirePermission>
            ),
          },
          {
            path: 'roles',
            element: (
              <RequirePermission permission="role:read">
                <RolesPage />
              </RequirePermission>
            ),
          },
          {
            path: 'permissions',
            element: (
              <RequirePermission permission="permission:read">
                <PermissionsPage />
              </RequirePermission>
            ),
          },
        ],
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
