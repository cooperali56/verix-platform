import { useCallback, useEffect, useMemo, useState } from 'react'

import { useAuth, type AuthUser } from '@/modules/auth'
import {
  useApiResource,
  type ApiResource,
} from '@/shared/hooks/use-api-resource'

import { listAiProjects, type AiProject } from './api'
import {
  persistSelectedProject,
  readSelectedProject,
} from './project-selection'

export type AiProjectContext = {
  user: AuthUser | null
  projects: ApiResource<AiProject[]>
  projectList: AiProject[]
  project: AiProject | undefined
  selectProject: (projectId: string) => void
}

export function useAiProject(): AiProjectContext {
  const { state } = useAuth()
  const user = state.status === 'authenticated' ? state.user : null
  const projects = useApiResource(
    'ai-hub-projects',
    listAiProjects,
    Boolean(user),
  )
  const projectList = useMemo(() => projects.data ?? [], [projects.data])
  const [selectedId, setSelectedId] = useState(() =>
    readSelectedProject(user?.id),
  )

  const project = useMemo(() => {
    if (projectList.length === 0) return undefined
    return projectList.find((item) => item.id === selectedId) ?? projectList[0]
  }, [projectList, selectedId])

  useEffect(() => {
    if (project) persistSelectedProject(user?.id, project.id)
  }, [project, user?.id])

  const selectProject = useCallback(
    (projectId: string) => {
      setSelectedId(projectId)
      persistSelectedProject(user?.id, projectId)
    },
    [user?.id],
  )

  return { user, projects, projectList, project, selectProject }
}
