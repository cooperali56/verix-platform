import { createFileRoute } from '@tanstack/react-router'

import { syncPrincipal } from '@/features/auth'
import { ProjectScope } from '@/features/projects'

function ProjectRoute() {
  const { projectId } = Route.useParams()
  return <ProjectScope projectId={projectId} />
}

export const Route = createFileRoute('/projects/$projectId')({
  beforeLoad: ({ preload }) => {
    if (!preload) return syncPrincipal()
  },
  component: ProjectRoute,
})
