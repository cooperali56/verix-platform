import { lazy, Suspense, type ReactNode } from 'react'
import {
  createBrowserRouter,
  RouterProvider,
  type RouteObject,
} from 'react-router-dom'

import { Spinner } from '@/design-system'
import { RequireAuth } from '@/modules/auth'
import { FoundationPage } from '@/pages/foundation-page/foundation-page'
import { LoginPage } from '@/pages/login-page/login-page'
import { NotFoundPage } from '@/pages/not-found-page/not-found-page'
import { ProtectedPlaceholderPage } from '@/pages/protected-placeholder-page/protected-placeholder-page'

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
    element: <FoundationPage />,
    errorElement: <RouteErrorBoundary />,
  },
  {
    path: '/login',
    element: <LoginPage />,
    errorElement: <RouteErrorBoundary />,
  },
  {
    path: '/app',
    element: (
      <RequireAuth>
        <ProtectedPlaceholderPage />
      </RequireAuth>
    ),
    errorElement: <RouteErrorBoundary />,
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
