import type { components } from '@/api/generated/schema'
import { apiClient } from '@/shared/api/client'

export type UserDetails = components['schemas']['UserDetails']
export type UserPage = components['schemas']['Page_UserDetails_']
export type RoleCatalog = components['schemas']['RoleCatalog']
export type RoleDetails = components['schemas']['RoleDetails']
export type LoginDetails = components['schemas']['LoginDetails']

export type UserListQuery = {
  q: string
  enabled?: boolean
  roleId?: string
  limit: number
  offset: number
}

export type OneTimeCredential = {
  code: string
  digest: string
}

export function listUsers(
  query: UserListQuery,
  signal: AbortSignal,
): Promise<UserPage> {
  const params = new URLSearchParams()
  if (query.q) params.set('q', query.q)
  if (query.enabled !== undefined) params.set('enabled', String(query.enabled))
  if (query.roleId) params.set('role_id', query.roleId)
  params.set('limit', String(query.limit))
  params.set('offset', String(query.offset))
  return apiClient.request<UserPage>(`/identity/users?${params}`, { signal })
}

export function getUser(id: string, signal: AbortSignal): Promise<UserDetails> {
  return apiClient.request<UserDetails>(`/identity/users/${id}`, { signal })
}

export function listRoles(signal: AbortSignal): Promise<RoleCatalog> {
  return apiClient.request<RoleCatalog>('/identity/roles', { signal })
}

export function roleLabel(role: RoleDetails): string {
  return role.display_name || role.name
}

export function getUserLogins(
  id: string,
  signal: AbortSignal,
): Promise<LoginDetails[]> {
  return apiClient.request<LoginDetails[]>(`/identity/users/${id}/logins`, {
    signal,
  })
}

export function createUser(input: {
  username: string
  display_name?: string | null
  digest: string
}): Promise<UserDetails> {
  return apiClient.request<UserDetails>('/identity/users', {
    method: 'POST',
    body: input,
  })
}

export function updateUser(
  id: string,
  input: { username: string; display_name?: string | null },
): Promise<UserDetails> {
  return apiClient.request<UserDetails>(`/identity/users/${id}`, {
    method: 'PUT',
    body: input,
  })
}

export function resetUserPassword(id: string, digest: string): Promise<void> {
  return apiClient.request<void>(`/identity/users/${id}/password-reset`, {
    method: 'PUT',
    body: { digest },
  })
}

export function setUserRoles(id: string, roles: string[]): Promise<void> {
  return apiClient.request<void>(`/identity/members/${id}/roles`, {
    method: 'PUT',
    body: { roles },
  })
}

export function setUserStatus(id: string, enabled: boolean): Promise<void> {
  return apiClient.request<void>(`/identity/members/${id}/status`, {
    method: 'PUT',
    body: { enabled },
  })
}

export async function createOneTimeCredential(): Promise<OneTimeCredential> {
  if (!globalThis.crypto?.getRandomValues || !globalThis.crypto.subtle) {
    throw new Error('当前浏览器不支持安全的一次性凭据生成。')
  }
  const bytes = new Uint8Array(32)
  globalThis.crypto.getRandomValues(bytes)
  const code = Array.from(bytes, (byte) =>
    byte.toString(16).padStart(2, '0'),
  ).join('')
  const digestBuffer = await globalThis.crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(code),
  )
  const digest = Array.from(new Uint8Array(digestBuffer), (byte) =>
    byte.toString(16).padStart(2, '0'),
  ).join('')
  return { code, digest }
}

export function recoverAccount(input: {
  username: string
  code: string
  newPassword: string
}): Promise<void> {
  return apiClient.request<void>('/identity/recover', {
    method: 'POST',
    auth: false,
    handleSession: false,
    body: {
      username: input.username,
      code: input.code,
      new_password: input.newPassword,
    },
  })
}

export function roleName(roleId: string, roles: RoleDetails[]): string {
  return (
    roles.find((role) => role.id === roleId)?.display_name ??
    roles.find((role) => role.id === roleId)?.name ??
    roleId.slice(0, 8)
  )
}
