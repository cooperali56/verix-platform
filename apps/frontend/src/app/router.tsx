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
import { PermissionsPage } from '@/modules/permissions/permissions-page'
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
