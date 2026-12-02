import { queryOptions } from '@tanstack/react-query'

import { apiClient } from '@/api/client'
import type { components, paths } from '@/api/generated/schema'

export type Account = components['schemas']['UserDetails']
export type Login = components['schemas']['LoginDetails']
export type Profile = components['schemas']['Profile']
export type Session = components['schemas']['SessionDetails']
type UserQuery = NonNullable<
  paths['/api/v1/identity/users']['get']['parameters']['query']
>
type AccountPage =
  paths['/api/v1/identity/users']['get']['responses'][200]['content']['application/json']

export const userListKey = ['identity', 'users'] as const
export const usersQuery = (params: UserQuery) =>
  queryOptions({
    queryKey: [...userListKey, params],
    queryFn: async ({ signal }) =>
      (await apiClient.get<AccountPage>('/identity/users', { params, signal }))
        .data,
  })

export const accountQuery = (id: string) =>
  queryOptions({
    queryKey: [...userListKey, 'detail', id],
    queryFn: async ({ signal }) =>
      (await apiClient.get<Account>(`/identity/users/${id}`, { signal })).data,
  })

export const profileQuery = queryOptions({
  queryKey: ['account', 'profile'],
  queryFn: async ({ signal }) =>
    (await apiClient.get<Profile>('/identity/profile', { signal })).data,
})

export const sessionsQuery = queryOptions({
  queryKey: ['account', 'sessions'],
  queryFn: async ({ signal }) =>
    (await apiClient.get<Session[]>('/identity/profile/sessions', { signal }))
      .data,
})

export const loginsQuery = (id?: string) =>
  queryOptions({
    queryKey: id ? [...userListKey, 'logins', id] : ['account', 'logins'],
    queryFn: async ({ signal }) =>
      (
        await apiClient.get<Login[]>(
          id ? `/identity/users/${id}/logins` : '/identity/profile/logins',
          { signal },
        )
      ).data,
  })

export async function newCode() {
  const hex = (bytes: Uint8Array) =>
    Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('')
  const code = hex(crypto.getRandomValues(new Uint8Array(32)))
  const digest = hex(
    new Uint8Array(
      await crypto.subtle.digest('SHA-256', new TextEncoder().encode(code)),
    ),
  )
  return { code, digest }
}
