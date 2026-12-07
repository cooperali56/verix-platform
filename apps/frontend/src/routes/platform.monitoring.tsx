import { createFileRoute } from '@tanstack/react-router'

import {
  AccessDenied,
  can,
  syncPrincipal,
  usePermissions,
} from '@/features/auth'
import { SystemMonitoringPage } from '@/features/system'

function ProtectedMonitoring() {
  const permissions = usePermissions()
  return can(permissions, 'system:read') ? (
    <SystemMonitoringPage />
  ) : (
    <AccessDenied />
  )
}

export const Route = createFileRoute('/platform/monitoring')({
  beforeLoad: ({ preload }) => {
    if (!preload) return syncPrincipal()
  },
  component: ProtectedMonitoring,
})
