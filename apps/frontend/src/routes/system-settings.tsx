import { createFileRoute } from '@tanstack/react-router'

import { syncPrincipal } from '@/features/auth'
import { ConfigurationPage } from '@/features/configuration'

export const Route = createFileRoute('/system-settings')({
  beforeLoad: ({ preload }) => {
    if (!preload) return syncPrincipal()
  },
  component: ConfigurationPage,
})
