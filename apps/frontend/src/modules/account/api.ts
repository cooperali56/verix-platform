import type { components } from '@/api/generated/schema'
import { apiClient } from '@/shared/api/client'

export type Profile = components['schemas']['Profile']
export type SessionDetails = components['schemas']['SessionDetails']
export type LoginDetails = components['schemas']['LoginDetails']

export function getProfile(signal: AbortSignal): Promise<Profile> {
  return apiClient.request<Profile>('/identity/profile', { signal })
}

let sharedProfile: { userId: string; promise: Promise<Profile> } | null = null

/**
 * Deduplicate the profile read shared by the account menu and the home
 * heading. The request is intentionally not tied to one caller's AbortSignal:
 * two components on the same page may mount and unmount independently.
 */
export function getSharedProfile(userId: string): Promise<Profile> {
  if (!userId) return Promise.reject(new Error('A user id is required.'))
  if (sharedProfile?.userId === userId) return sharedProfile.promise
  const promise = apiClient.request<Profile>('/identity/profile')
  const entry = { userId, promise }
  sharedProfile = entry
  promise.catch(() => {
    if (sharedProfile === entry) sharedProfile = null
  })
  return promise
}

export function clearSharedProfile() {
  sharedProfile = null
}

export function updateProfile(displayName: string | null): Promise<Profile> {
  return apiClient
    .request<Profile>('/identity/profile', {
      method: 'PUT',
      body: { display_name: displayName },
    })
    .then((profile) => {
      clearSharedProfile()
      return profile
    })
}

export function changePassword(input: {
  currentPassword: string
  newPassword: string
}): Promise<void> {
  return apiClient.request<void>('/identity/profile/password', {
    method: 'PUT',
    body: {
      current_password: input.currentPassword,
      new_password: input.newPassword,
    },
  })
}

export function listSessions(signal: AbortSignal): Promise<SessionDetails[]> {
  return apiClient.request<SessionDetails[]>('/identity/profile/sessions', {
    signal,
  })
}

export function revokeOtherSessions(): Promise<void> {
  return apiClient.request<void>('/identity/profile/sessions', {
    method: 'DELETE',
  })
}

export function revokeSession(id: string): Promise<void> {
  return apiClient.request<void>(`/identity/profile/sessions/${id}`, {
    method: 'DELETE',
  })
}

export function listMyLogins(signal: AbortSignal): Promise<LoginDetails[]> {
  return apiClient.request<LoginDetails[]>('/identity/profile/logins', {
    signal,
  })
}
