import { createFileRoute, redirect } from '@tanstack/react-router'

import { validateTaskSearch } from '@/features/tasks'

export const Route = createFileRoute('/tasks')({
  validateSearch: validateTaskSearch,
  beforeLoad: ({ search }) => {
    throw redirect({ to: '/platform/tasks', search, replace: true })
  },
})
