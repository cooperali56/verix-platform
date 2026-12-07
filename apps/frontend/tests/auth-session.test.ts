import { describe, expect, it, vi } from 'vitest'

import { createAuthSession } from '@/modules/auth/session'
import type { AuthApi, AuthGrant } from '@/modules/auth/api'
import { ApiError } from '@/shared/api/errors'

const grant: AuthGrant = {
  access_token: 'access-token',
  expires_in: 300,
  user: {
    id: '019a0000-0000-7000-8000-000000000001',
    username: 'operator',
    is_admin: true,
    permissions: [],
  },
}

function apiWith(overrides: Partial<AuthApi> = {}): AuthApi {
  return {
    login: vi.fn(),
    refresh: vi.fn(),
    logout: vi.fn(),
    ...overrides,
  } as AuthApi
}

describe('auth session', () => {
  it('authenticates during initialization and exposes the access token', async () => {
    const refresh = vi.fn().mockResolvedValue(grant)
    const session = createAuthSession({ api: apiWith({ refresh }) })

    expect(session.getSnapshot()).toEqual({ status: 'unknown' })
    await session.initialize()

    expect(refresh).toHaveBeenCalledTimes(1)
    expect(session.getSnapshot()).toEqual({
      status: 'authenticated',
      user: grant.user,
    })
    expect(session.getAccessToken()).toBe('access-token')
  })

  it('becomes anonymous when refresh returns 401', async () => {
    const refresh = vi
      .fn()
      .mockRejectedValue(
        new ApiError('Unauthorized', { status: 401, code: 'unauthenticated' }),
      )
    const session = createAuthSession({ api: apiWith({ refresh }) })

    await session.initialize()

    expect(session.getSnapshot()).toEqual({
      status: 'anonymous',
      expired: false,
    })
    expect(session.getAccessToken()).toBeUndefined()
  })

  it('reports a recoverable error for network failures', async () => {
    const refresh = vi
      .fn()
      .mockRejectedValue(new ApiError('offline', { code: 'network' }))
    const session = createAuthSession({ api: apiWith({ refresh }) })

    await session.initialize()

    expect(session.getSnapshot()).toMatchObject({ status: 'error' })
  })

  it('logs in and out through the auth API', async () => {
    const login = vi.fn().mockResolvedValue(grant)
    const logout = vi.fn().mockResolvedValue(undefined)
    const session = createAuthSession({ api: apiWith({ login, logout }) })

    await session.login({ username: 'operator', password: 'secret' })
    expect(session.getSnapshot()).toMatchObject({ status: 'authenticated' })
    expect(session.getAccessToken()).toBe('access-token')

    await session.logout()
    expect(logout).toHaveBeenCalledTimes(1)
    expect(session.getSnapshot()).toEqual({
      status: 'anonymous',
      expired: false,
    })
    expect(session.getAccessToken()).toBeUndefined()
  })

  it('refreshes once after an authenticated request is rejected', async () => {
    const refresh = vi
      .fn()
      .mockResolvedValueOnce(grant)
      .mockResolvedValueOnce({ ...grant, access_token: 'rotated-token' })
    const session = createAuthSession({ api: apiWith({ refresh }) })

    await session.initialize()
    session.handleUnauthorized()

    await vi.waitFor(() => expect(refresh).toHaveBeenCalledTimes(2))
    expect(session.getAccessToken()).toBe('rotated-token')
  })

  it('marks an authenticated session as expired when refresh is rejected', async () => {
    const refresh = vi
      .fn()
      .mockResolvedValueOnce(grant)
      .mockRejectedValueOnce(
        new ApiError('Unauthorized', { status: 401, code: 'unauthenticated' }),
      )
    const session = createAuthSession({ api: apiWith({ refresh }) })

    await session.initialize()
    session.handleUnauthorized()

    await vi.waitFor(() =>
      expect(session.getSnapshot()).toEqual({
        status: 'anonymous',
        expired: true,
      }),
    )
  })

  it('notifies subscribers when state changes', async () => {
    const listener = vi.fn()
    const session = createAuthSession({
      api: apiWith({
        refresh: vi.fn().mockRejectedValue(new ApiError('no', { status: 401 })),
      }),
    })
    session.subscribe(listener)

    await session.initialize()

    expect(listener).toHaveBeenCalled()
  })
})
