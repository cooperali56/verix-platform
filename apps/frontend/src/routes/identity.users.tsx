import { createFileRoute } from '@tanstack/react-router'

import { UsersPage } from '@/features/accounts'
import {
  AccessDenied,
  can,
  syncPrincipal,
  usePermissions,
} from '@/features/auth'

function ProtectedUsers() {
  const permissions = usePermissions()
  const { role } = Route.useSearch()
  return can(permissions, 'user:read') ? (
    <UsersPage key={role} initialRole={role} />
  ) : (
    <AccessDenied />
  )
}

export const validateUsersSearch = (
  search: Record<string, unknown>,
): { role?: string } =>
  typeof search.role === 'string' &&
  /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(search.role)
    ? { role: search.role }
    : {}

export const Route = createFileRoute('/identity/users')({
  validateSearch: validateUsersSearch,
  beforeLoad: ({ preload }) => {
    if (!preload) return syncPrincipal()
  },
  component: ProtectedUsers,
})
