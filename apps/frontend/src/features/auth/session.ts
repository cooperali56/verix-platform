import { CanceledError } from 'axios'
import { create } from 'zustand'

import { configureApiSession, createApiClient } from '@/api/client'
import { rotateSessionScope, sessionSignal } from '@/api/session-scope'
import { ApiError } from '@/api/errors'
import type { components } from '@/api/generated/schema'

type Grant = components['schemas']['AccessResponse']
type Credentials = components['schemas']['LoginRequest']
type Session =
  | { kind: 'unknown' }
  | { kind: 'anonymous'; expired: boolean }
  | { kind: 'authenticated'; user: Grant['user'] }

export const useSession = create<{
  session: Session
  scope: AbortSignal
  generation: number
}>(() => ({
  session: { kind: 'unknown' },
  scope: sessionSignal(),
  generation: 0,
}))

const authApi = createApiClient()
const csrf = { headers: { 'X-Verix-CSRF': '1' } }
let accessToken: string | undefined
let refreshTimer: ReturnType<typeof setTimeout> | undefined
let refreshInFlight: { scope: AbortSignal; request: Promise<void> } | undefined
let channel: BroadcastChannel | undefined

function clearSession(expired: boolean) {
  clearTimeout(refreshTimer)
  accessToken = undefined
  useSession.setState(({ generation }) => ({
    session: { kind: 'anonymous', expired },
    scope: rotateSessionScope(),
    generation: generation + 1,
  }))
}

function scheduleRefresh(delay: number) {
  clearTimeout(refreshTimer)
  refreshTimer = setTimeout(() => {
    const scope = sessionSignal()
    void refreshSession().catch(() => {
      if (!scope.aborted) scheduleRefresh(30_000)
    })
  }, delay)
}

function applyGrant(grant: Grant, replace = false) {
  const { session, scope, generation } = useSession.getState()
  const boundary = replace || session.kind !== 'authenticated'
  accessToken = grant.access_token
  useSession.setState({
    session: { kind: 'authenticated', user: grant.user },
    scope: boundary ? rotateSessionScope() : scope,
    generation: boundary ? generation + 1 : generation,
  })
  scheduleRefresh(Math.max(1_000, (grant.expires_in - 10) * 1_000))
}

async function cookieOperation<T>(action: () => Promise<T>): Promise<T> {
  // Browsers share the refresh cookie across tabs. Serialize writes before sending requests.
  return navigator.locks
    ? navigator.locks.request('verix-auth-cookie', action)
    : action()
}

function sessionChannel() {
  if (!channel && typeof BroadcastChannel !== 'undefined') {
    channel = new BroadcastChannel('verix-session')
    channel.onmessage = (event: MessageEvent<unknown>) => {
      if (event.data === 'signed-out') clearSession(false)
    }
  }
  return channel
}

export function refreshSession(): Promise<void> {
  const scope = sessionSignal()
  if (refreshInFlight?.scope === scope) return refreshInFlight.request
  const request = cookieOperation(async () => {
    const previous = useSession.getState().session
    if (scope.aborted || previous.kind === 'anonymous') return
    try {
      const { data } = await authApi.post<Grant>(
        '/identity/refresh',
        undefined,
        csrf,
      )
      if (scope.aborted) return
      if (
        previous.kind === 'authenticated' &&
        data.user.id !== previous.user.id
      ) {
        clearSession(true)
        return
      }
      applyGrant(data)
    } catch (error) {
      if (scope.aborted) return
      if (!(error instanceof ApiError) || error.status !== 401) throw error
      clearSession(previous.kind === 'authenticated')
    }
  }).finally(() => {
    if (refreshInFlight?.request === request) refreshInFlight = undefined
  })
  refreshInFlight = { scope, request }
  return request
}

let principalRequest: { token: string; request: Promise<void> } | undefined

export function syncPrincipal() {
  const token = accessToken
  const scope = sessionSignal()
  if (!token || useSession.getState().session.kind !== 'authenticated')
    return Promise.resolve()
  if (principalRequest?.token !== token) {
    const request = authApi
      .get<Grant['user']>('/identity/me', {
        headers: { Authorization: `Bearer ${token}` },
      })
      .then(({ data }) => {
        if (
          !scope.aborted &&
          accessToken === token &&
          useSession.getState().session.kind === 'authenticated'
        )
          useSession.setState({
            session: { kind: 'authenticated', user: data },
          })
      })
      .catch((error: unknown) => {
        if (scope.aborted) return
        if (
          error instanceof ApiError &&
          error.status === 401 &&
          accessToken === token
        )
          return refreshSession()
        throw error
      })
      .finally(() => {
        if (principalRequest?.request === request) principalRequest = undefined
      })
    principalRequest = { token, request }
  }
  return principalRequest.request
}

export async function ensureSession() {
  sessionChannel()
  if (useSession.getState().session.kind === 'unknown') await refreshSession()
  return useSession.getState().session
}

export function signIn(credentials: Credentials) {
  return cookieOperation(async () => {
    const scope = sessionSignal()
    const { data } = await authApi.post<Grant>(
      '/identity/login',
      credentials,
      csrf,
    )
    if (scope.aborted && useSession.getState().session.kind === 'authenticated')
      throw new CanceledError()
    applyGrant(data, true)
  })
}

export function signOut() {
  const scope = sessionSignal()
  return cookieOperation(async () => {
    if (scope.aborted) return
    await authApi.post('/identity/logout', undefined, csrf)
    if (scope.aborted) return
    clearSession(false)
    sessionChannel()?.postMessage('signed-out')
  })
}

configureApiSession({
  authorization: () => accessToken && `Bearer ${accessToken}`,
  onForbidden: () => {
    void syncPrincipal().catch(() => undefined)
  },
  onUnauthorized: () => {
    if (useSession.getState().session.kind !== 'authenticated') return
    const scope = sessionSignal()
    void refreshSession().catch(() => {
      if (!scope.aborted) scheduleRefresh(30_000)
    })
  },
})
