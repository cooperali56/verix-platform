import { createFileRoute } from '@tanstack/react-router'

import { syncPrincipal } from '@/features/auth'
import { TaskPage, validateTaskSearch } from '@/features/tasks'

export const Route = createFileRoute('/tasks')({
  validateSearch: validateTaskSearch,
  beforeLoad: ({ preload }) => {
    if (!preload) return syncPrincipal()
  },
  component: TaskPage,
})
