import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'

import { ToastProvider } from '@/design-system'
import { AuthProvider } from '@/modules/auth'
import type { AuthApi, AuthGrant } from '@/modules/auth/api'
import { createAuthSession } from '@/modules/auth/session'
import { UserManagementPage } from '@/modules/users/user-management-page'
import { apiClient } from '@/shared/api'

const adminGrant: AuthGrant = {
  access_token: 'access-token',
  expires_in: 300,
  user: {
    id: 'admin-1',
    username: 'admin',
    is_admin: true,
    permissions: [
      'user:read',
      'user:create',
      'user:update',
      'user:assign',
      'user:status',
      'user:reset-password',
      'role:read',
    ] as AuthGrant['user']['permissions'],
  },
}

const usersPage = {
  items: [
    {
      id: 'user-1',
      business_number: 'USR-0001',
      username: 'operator',
      display_name: 'Operator',
      enabled: true,
      created_at: '2026-12-07T08:00:00Z',
      roles: ['role-1'],
    },
  ],
  total: 1,
  limit: 20,
  offset: 0,
}

const roles = {
  roles: [
    {
      id: 'role-1',
      business_number: 'ROL-0001',
      name: 'system-viewer',
      display_name: '系统查看员',
      description: null,
      builtin: true,
      enabled: true,
      created_at: '2026-12-07T08:00:00Z',
      permissions: ['system:read'],
      user_count: 0,
      permission_count: 1,
    },
  ],
  permissions: ['system:read'],
  protected_permissions: [],
  stats: { total: 1, enabled: 1, builtin: 1 },
  total: 1,
  limit: null,
  offset: 0,
}

function renderPage() {
  const api = {
    login: vi.fn(),
    refresh: vi.fn().mockResolvedValue(adminGrant),
    logout: vi.fn(),
  } as AuthApi
  render(
    <ToastProvider>
      <AuthProvider session={createAuthSession({ api })}>
        <MemoryRouter>
          <UserManagementPage />
        </MemoryRouter>
      </AuthProvider>
    </ToastProvider>,
  )
}

describe('UserManagementPage', () => {
  it('renders real user rows and creates a one-time credential', async () => {
    const request = vi.spyOn(apiClient, 'request').mockImplementation((async (
      path: string,
      options?: { method?: string },
    ) => {
      if (path === '/identity/roles') return roles
      if (path.startsWith('/identity/users') && options?.method === 'POST') {
        return {
          id: 'user-2',
          business_number: 'USR-0002',
          username: 'newuser',
          display_name: 'New User',
          enabled: true,
          created_at: '2026-12-07T08:00:00Z',
          roles: [],
        }
      }
      if (path.startsWith('/identity/users')) return usersPage
      if (path.startsWith('/identity/members/')) return undefined
      throw new Error(`Unexpected path ${path}`)
    }) as typeof apiClient.request)

    renderPage()
    expect(await screen.findByText('Operator')).not.toBeNull()
    const user = userEvent.setup()
    await user.click(screen.getByRole('button', { name: '新建用户' }))
    await user.type(
      await screen.findByRole('textbox', { name: /^账号/ }),
      'newuser',
    )
    await user.type(
      screen.getByRole('textbox', { name: /^显示名称/ }),
      'New User',
    )
    await user.click(screen.getByRole('button', { name: '创建并生成凭据' }))

    expect(await screen.findByText('一次性设置凭据')).not.toBeNull()
    expect(screen.getByText(/^[a-f0-9]{64}$/)).not.toBeNull()
    expect(request).toHaveBeenCalled()
    await waitFor(() => expect(screen.getByText('newuser')).not.toBeNull())
  })

  it('hides create when the account lacks user:create', async () => {
    vi.spyOn(apiClient, 'request').mockImplementation((async (path: string) => {
      if (path === '/identity/roles') return roles
      if (path.startsWith('/identity/users')) return usersPage
      throw new Error(`Unexpected path ${path}`)
    }) as typeof apiClient.request)
    const api = {
      login: vi.fn(),
      refresh: vi.fn().mockResolvedValue({
        ...adminGrant,
        user: {
          ...adminGrant.user,
          is_admin: false,
          permissions: ['user:read'],
        },
      }),
      logout: vi.fn(),
    } as AuthApi
    render(
      <ToastProvider>
        <AuthProvider session={createAuthSession({ api })}>
          <MemoryRouter>
            <UserManagementPage />
          </MemoryRouter>
        </AuthProvider>
      </ToastProvider>,
    )
    expect(await screen.findByText('Operator')).not.toBeNull()
    expect(screen.queryByRole('button', { name: '新建用户' })).toBeNull()
  })
})
