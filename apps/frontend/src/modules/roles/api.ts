import type { components } from '@/api/generated/schema'
import { apiClient } from '@/shared/api/client'

export type RoleCatalog = components['schemas']['RoleCatalog']
export type RoleDetails = components['schemas']['RoleDetails']
export type RoleMember = components['schemas']['RoleMember']
export type Permission = components['schemas']['Permission']

export type RoleQuery = {
  q: string
  enabled?: boolean
  builtin?: boolean
  limit: number
  offset: number
}

export function queryRoles(
  query: RoleQuery,
  signal: AbortSignal,
): Promise<RoleCatalog> {
  const params = new URLSearchParams()
  if (query.q) params.set('q', query.q)
  if (query.enabled !== undefined) params.set('enabled', String(query.enabled))
  if (query.builtin !== undefined) params.set('builtin', String(query.builtin))
  params.set('limit', String(query.limit))
  params.set('offset', String(query.offset))
  return apiClient.request<RoleCatalog>(`/identity/roles?${params}`, { signal })
}

export function getRoleUsers(
  roleId: string,
  signal: AbortSignal,
): Promise<RoleMember[]> {
  return apiClient.request<RoleMember[]>(`/identity/roles/${roleId}/users`, {
    signal,
  })
}

export function createRole(input: {
  name: string
  display_name?: string | null
  description?: string | null
  permissions: Permission[]
}): Promise<RoleDetails> {
  return apiClient.request<RoleDetails>('/identity/roles', {
    method: 'POST',
    body: input,
  })
}

export function updateRole(
  id: string,
  input: {
    name: string
    display_name?: string | null
    description?: string | null
    permissions: Permission[]
  },
): Promise<RoleDetails> {
  return apiClient.request<RoleDetails>(`/identity/roles/${id}`, {
    method: 'PUT',
    body: input,
  })
}

export function setRoleStatus(id: string, enabled: boolean): Promise<void> {
  return apiClient.request<void>(`/identity/roles/${id}/status`, {
    method: 'PUT',
    body: { enabled },
  })
}

export function deleteRole(id: string): Promise<void> {
  return apiClient.request<void>(`/identity/roles/${id}`, { method: 'DELETE' })
}

export function roleLabel(role: RoleDetails): string {
  return role.display_name || role.name
}
