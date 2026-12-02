import { createFileRoute } from '@tanstack/react-router'

import { syncPrincipal } from '@/features/auth'
import { ProjectsPage } from '@/features/projects'

export const Route = createFileRoute('/projects/')({
  beforeLoad: ({ preload }) => {
    if (!preload) return syncPrincipal()
  },
  component: ProjectsPage,
})
