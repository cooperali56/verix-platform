import { queryOptions } from '@tanstack/react-query'

import { apiClient } from '@/api/client'
import type { components } from '@/api/generated/schema'

export const projectIdPattern = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i
export type Project = components['schemas']['Project']
export type ProjectCreate = components['schemas']['ProjectCreate']

export const projectsQuery = queryOptions({
  queryKey: ['projects', 'list'],
  queryFn: async ({ signal }) =>
    (await apiClient.get<Project[]>('/projects', { signal })).data,
})

export const projectQuery = (id: string) =>
  queryOptions({
    queryKey: ['projects', 'scope', id],
    queryFn: async ({ signal }) =>
      (await apiClient.get<Project>(`/projects/${id}`, { signal })).data,
    staleTime: 0,
    gcTime: 0,
  })

export async function createProject(payload: ProjectCreate) {
  return (await apiClient.post<Project>('/projects', payload)).data
}
