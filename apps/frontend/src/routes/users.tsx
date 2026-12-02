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
  return can(permissions, 'user:read') ? <UsersPage /> : <AccessDenied />
}

export const Route = createFileRoute('/users')({
  beforeLoad: ({ preload }) => {
    if (!preload) return syncPrincipal()
  },
  component: ProtectedUsers,
})
