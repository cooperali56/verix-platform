import { createFileRoute, useNavigate } from '@tanstack/react-router'

import { LoginPage } from '@/features/auth'

function LoginRoute() {
  const navigate = useNavigate()
  const { next } = Route.useSearch()
  const { workspaceReturnPath } = Route.useRouteContext()
  return (
    <LoginPage
      onSignedIn={() =>
        void navigate({
          href: (next && workspaceReturnPath(next)) || '/',
          replace: true,
        })
      }
    />
  )
}

export const Route = createFileRoute('/login')({
  validateSearch: (search: Record<string, unknown>) => ({
    next: typeof search.next === 'string' ? search.next : undefined,
  }),
  component: LoginRoute,
})
