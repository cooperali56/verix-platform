import { createFileRoute } from '@tanstack/react-router'

import {
  AccessDenied,
  can,
  syncPrincipal,
  usePermissions,
} from '@/features/auth'
import { RolesPage } from '@/features/roles'

function ProtectedRoles() {
  const permissions = usePermissions()
  return can(permissions, 'role:read') ? <RolesPage /> : <AccessDenied />
}

export const Route = createFileRoute('/identity/roles')({
  beforeLoad: ({ preload }) => {
    if (!preload) return syncPrincipal()
  },
  component: ProtectedRoles,
})
