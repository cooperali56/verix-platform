import { queryOptions } from '@tanstack/react-query'

import { apiClient } from '@/api/client'
import type { components } from '@/api/generated/schema'

export type Role = components['schemas']['RoleDetails']
export type RoleCatalog = components['schemas']['RoleCatalog']
export type Member = components['schemas']['Membership']

export const rolesQuery = queryOptions({
  queryKey: ['identity', 'roles'],
  queryFn: async ({ signal }) =>
    (await apiClient.get<RoleCatalog>('/identity/roles', { signal })).data,
  staleTime: 0,
})

export const membersQuery = queryOptions({
  queryKey: ['identity', 'members'],
  queryFn: async ({ signal }) =>
    (await apiClient.get<Member[]>('/identity/members', { signal })).data,
  staleTime: 0,
})
