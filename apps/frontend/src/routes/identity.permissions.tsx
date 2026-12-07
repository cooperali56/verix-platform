import { createFileRoute } from '@tanstack/react-router'

import {
  AccessDenied,
  can,
  syncPrincipal,
  usePermissions,
} from '@/features/auth'
import { RolesPage } from '@/features/roles'

function ProtectedPermissions() {
  const permissions = usePermissions()
  return can(permissions, 'role:read') ? (
    <RolesPage showMatrix />
  ) : (
    <AccessDenied />
  )
}

export const Route = createFileRoute('/identity/permissions')({
  beforeLoad: ({ preload }) => {
    if (!preload) return syncPrincipal()
  },
  component: ProtectedPermissions,
})
