import { createFileRoute } from '@tanstack/react-router'

import { ProjectOverview } from '@/features/projects'

export const Route = createFileRoute('/projects/$projectId/')({
  component: ProjectOverview,
})
