import { render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'

import { AuthProvider, RequirePermission } from '@/modules/auth'
import type { AuthApi, AuthGrant } from '@/modules/auth/api'
import { createAuthSession } from '@/modules/auth/session'

const baseGrant: AuthGrant = {
  access_token: 'access-token',
  expires_in: 300,
  user: {
    id: '019a0000-0000-7000-8000-000000000001',
    username: 'operator',
    is_admin: false,
    permissions: [],
  },
}

function renderGuard(grant: AuthGrant) {
  const api = {
    login: vi.fn(),
    refresh: vi.fn().mockResolvedValue(grant),
    logout: vi.fn(),
  } as AuthApi
  render(
    <AuthProvider session={createAuthSession({ api })}>
      <MemoryRouter initialEntries={['/private']}>
        <Routes>
          <Route
            path="/private"
            element={
              <RequirePermission permission="system:read">
                <p>受保护内容</p>
              </RequirePermission>
            }
          />
        </Routes>
      </MemoryRouter>
    </AuthProvider>,
  )
}

describe('RequirePermission', () => {
  it('renders content when the account has the permission', async () => {
    renderGuard({
      ...baseGrant,
      user: {
        ...baseGrant.user,
        permissions: ['system:read'] as AuthGrant['user']['permissions'],
      },
    })
    expect(await screen.findByText('受保护内容')).not.toBeNull()
  })

  it('renders a clear denial when the permission is missing', async () => {
    renderGuard(baseGrant)
    expect(await screen.findByText('没有访问权限')).not.toBeNull()
    expect(screen.queryByText('受保护内容')).toBeNull()
  })
})
