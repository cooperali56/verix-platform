import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'

import { AuthProvider, RequireAuth } from '@/modules/auth'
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

function renderGuard(session = createAuthSession({ api: apiWith() })) {
  render(
    <AuthProvider session={session}>
      <MemoryRouter initialEntries={['/private']}>
        <Routes>
          <Route path="/login" element={<p>登录占位</p>} />
          <Route
            path="/private"
            element={
              <RequireAuth>
                <p>受保护内容</p>
              </RequireAuth>
            }
          />
        </Routes>
      </MemoryRouter>
    </AuthProvider>,
  )
}

describe('RequireAuth', () => {
  it('redirects anonymous sessions to the configured login route', async () => {
    renderGuard(
      createAuthSession({
        api: apiWith({
          refresh: vi.fn().mockRejectedValue(
            new ApiError('Unauthorized', {
              status: 401,
              code: 'unauthenticated',
            }),
          ),
        }),
      }),
    )

    expect(await screen.findByText('登录占位')).not.toBeNull()
  })

  it('renders protected content for an authenticated session', async () => {
    renderGuard(
      createAuthSession({
        api: apiWith({ refresh: vi.fn().mockResolvedValue(grant) }),
      }),
    )

    expect(await screen.findByText('受保护内容')).not.toBeNull()
  })

  it('shows a retryable error when the session cannot be checked', async () => {
    const refresh = vi
      .fn()
      .mockRejectedValueOnce(new ApiError('offline', { code: 'network' }))
      .mockResolvedValueOnce(grant)
    renderGuard(createAuthSession({ api: apiWith({ refresh }) }))

    expect(await screen.findByText('无法确认登录状态')).not.toBeNull()
    await userEvent
      .setup()
      .click(screen.getByRole('button', { name: '重新加载' }))
    expect(await screen.findByText('受保护内容')).not.toBeNull()
  })
})
