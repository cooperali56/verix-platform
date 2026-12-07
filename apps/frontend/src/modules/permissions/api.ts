import type { components } from '@/api/generated/schema'
import { apiClient } from '@/shared/api/client'

export type PermissionDetails = components['schemas']['PermissionDetails']
export type PermissionRoleListing =
  components['schemas']['PermissionRoleListing']

export function listPermissions(
  signal: AbortSignal,
): Promise<PermissionDetails[]> {
  return apiClient.request<PermissionDetails[]>('/identity/permissions', {
    signal,
  })
}

export function getPermission(
  code: string,
  signal: AbortSignal,
): Promise<PermissionRoleListing> {
  return apiClient.request<PermissionRoleListing>(
    `/identity/permissions/${encodeURIComponent(code)}`,
    { signal },
  )
}
