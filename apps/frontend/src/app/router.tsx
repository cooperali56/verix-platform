import {
  createBrowserRouter,
  Navigate,
  RouterProvider,
  type RouteObject,
} from 'react-router-dom'

import { AppShell } from '@/layouts/app-shell/app-shell'
import { AI_HUB_ENTRY_PERMISSIONS } from '@/layouts/app-shell/navigation'
import { AccessIndexRedirect } from '@/modules/access/access-workspace'
import { AccountSettingsPage } from '@/modules/account/account-settings-page'
import { AiOverviewPage } from '@/modules/ai-hub/ai-overview-page'
import { RequireAuth, RequirePermission } from '@/modules/auth'
import { HomePage } from '@/modules/home/home-page'
import { PermissionsPage } from '@/modules/permissions/permissions-page'
import { AboutPage } from '@/modules/platform/about-page'
import { AuditPage } from '@/modules/platform/audit-page'
import {
  GeneralSettingsPage,
  SecuritySettingsPage,
} from '@/modules/platform/config-section'
import { HealthPage } from '@/modules/platform/health-page'
import { PlatformIndexRedirect } from '@/modules/platform/platform-workspace'
import { SchedulePage } from '@/modules/platform/schedule-page'
import { TasksPage } from '@/modules/platform/tasks-page'
import { RolesPage } from '@/modules/roles/roles-page'
import { UserManagementPage } from '@/modules/users/user-management-page'
import { AccountRecoveryPage } from '@/pages/account-recovery/account-recovery-page'
import { LoginPage } from '@/pages/login-page/login-page'
import { NotFoundPage } from '@/pages/not-found-page/not-found-page'

import { RouteErrorBoundary } from './route-error-boundary'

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
        path: 'ai',
        element: (
          <RequirePermission permissions={[...AI_HUB_ENTRY_PERMISSIONS]}>
            <AiOverviewPage />
          </RequirePermission>
        ),
      },
      { path: 'account', element: <AccountSettingsPage /> },
      {
        path: 'settings',
        children: [
          { index: true, element: <AccessIndexRedirect /> },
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
      {
        path: 'platform',
        children: [
          { index: true, element: <PlatformIndexRedirect /> },
          {
            path: 'health',
            element: (
              <RequirePermission permission="system:read">
                <HealthPage />
              </RequirePermission>
            ),
          },
          {
            path: 'general',
            element: (
              <RequirePermission permission="config:read">
                <GeneralSettingsPage />
              </RequirePermission>
            ),
          },
          {
            path: 'security',
            element: (
              <RequirePermission permission="config:read">
                <SecuritySettingsPage />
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
            path: 'about',
            element: (
              <RequirePermission permission="system:read">
                <AboutPage />
              </RequirePermission>
            ),
          },
        ],
      },
    ],
  },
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
