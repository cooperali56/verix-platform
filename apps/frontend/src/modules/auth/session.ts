import { isApiError, userMessage } from '@/shared/api/errors'

import {
  authApi,
  type AuthApi,
  type AuthGrant,
  type AuthUser,
  type Credentials,
} from './api'

export type AuthState =
  | { status: 'unknown' }
  | { status: 'anonymous'; expired: boolean }
  | { status: 'authenticated'; user: AuthUser }
  | { status: 'error'; message: string; requestId?: string }

export type AuthSession = {
  getSnapshot: () => AuthState
  subscribe: (listener: () => void) => () => void
  getAccessToken: () => string | undefined
  initialize: () => Promise<void>
  retry: () => Promise<void>
  login: (credentials: Credentials) => Promise<void>
  logout: () => Promise<void>
  refresh: () => Promise<void>
  handleUnauthorized: () => void
}

type SessionDeps = {
  api?: AuthApi
}

export function createAuthSession({
  api = authApi,
}: SessionDeps = {}): AuthSession {
  let state: AuthState = { status: 'unknown' }
  let accessToken: string | undefined
  let pendingRefresh: Promise<void> | undefined
  const listeners = new Set<() => void>()

  function setState(next: AuthState) {
    state = next
    listeners.forEach((listener) => listener())
  }

  function subscribe(listener: () => void) {
    listeners.add(listener)
    return () => listeners.delete(listener)
  }

  function applyGrant(grant: AuthGrant) {
    accessToken = grant.access_token
    setState({ status: 'authenticated', user: grant.user })
  }

  function clear(expired = false) {
    accessToken = undefined
    setState({ status: 'anonymous', expired })
  }

  async function refresh() {
    if (pendingRefresh) return pendingRefresh
    pendingRefresh = (async () => {
      try {
        applyGrant(await api.refresh())
      } catch (error) {
        if (isApiError(error) && error.status === 401) {
          // A rejected refresh after an authenticated session means it expired.
          clear(state.status === 'authenticated')
          return
        }
        setState({
          status: 'error',
          message: userMessage(error, '会话检测失败，请稍后重试。'),
          requestId: isApiError(error) ? error.requestId : undefined,
        })
      } finally {
        pendingRefresh = undefined
      }
    })()
    return pendingRefresh
  }

  async function initialize() {
    if (state.status !== 'unknown') return
    await refresh()
  }

  async function retry() {
    setState({ status: 'unknown' })
    await refresh()
  }

  async function login(credentials: Credentials) {
    try {
      applyGrant(await api.login(credentials))
    } catch (error) {
      setState({ status: 'anonymous', expired: false })
      throw error
    }
  }

  async function logout() {
    try {
      await api.logout()
    } finally {
      clear()
    }
  }

  function handleUnauthorized() {
    if (state.status === 'authenticated') void refresh()
  }

  return {
    getSnapshot: () => state,
    subscribe,
    getAccessToken: () => accessToken,
    initialize,
    retry,
    login,
    logout,
    refresh,
    handleUnauthorized,
  }
}

export const authSession = createAuthSession()
