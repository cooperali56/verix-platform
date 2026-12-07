import { createFileRoute } from '@tanstack/react-router'

import { AuditPage } from '@/features/audit'
import { syncPrincipal } from '@/features/auth'

export const Route = createFileRoute('/platform/audit')({
  beforeLoad: ({ preload }) => {
    if (!preload) return syncPrincipal()
  },
  component: AuditPage,
})
