import type { components } from '@/api/generated/schema'
import { apiClient } from '@/shared/api/client'

export type AuthUser = components['schemas']['CurrentUser']
export type AuthGrant = components['schemas']['AccessResponse']
export type Credentials = components['schemas']['LoginRequest']

export type AuthApi = {
  login: (credentials: Credentials) => Promise<AuthGrant>
  refresh: () => Promise<AuthGrant>
  logout: () => Promise<void>
}

export const authApi: AuthApi = {
  login(credentials) {
    return apiClient.request<AuthGrant>('/identity/login', {
      method: 'POST',
      body: credentials,
      auth: false,
      handleSession: false,
    })
  },
  refresh() {
    return apiClient.request<AuthGrant>('/identity/refresh', {
      method: 'POST',
      auth: false,
      handleSession: false,
    })
  },
  logout() {
    return apiClient.request<void>('/identity/logout', {
      method: 'POST',
      handleSession: false,
    })
  },
}
