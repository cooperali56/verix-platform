import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { ThemeProvider, ToastProvider } from '@/design-system'
import {
  buildNavigation,
  findNavigationItem,
} from '@/layouts/app-shell/navigation'
import { AuthProvider, createAuthSession } from '@/modules/auth'
import { PermissionsPage } from '@/modules/permissions/permissions-page'
import { RolesPage } from '@/modules/roles/roles-page'
import { UserManagementPage } from '@/modules/users/user-management-page'
import { AccountRecoveryPage } from '@/pages/account-recovery/account-recovery-page'
import { apiClient } from '@/shared/api'

async function makeAuthedSession(permissions: string[]) {
  const session = createAuthSession({
    api: {
      login: vi.fn(),
      refresh: vi.fn().mockResolvedValue({
        access_token: 'tok',
        token_type: 'bearer',
        expires_in: 900,
        user: {
          id: 'u-admin',
          username: 'admin',
          status: 'active' as const,
          roles: ['platform_admin'],
          permissions,
        },
      }),
      logout: vi.fn().mockResolvedValue(undefined),
    },
  })
  await session.initialize()
  return session
}

describe('VERIX Atelier Access Management (Users / Roles / Permissions / Recover)', () => {
  afterEach(() => {
    vi.restoreAllMocks()
    window.localStorage.clear()
  })

  it('renders users table, opens floating drawer, and toggles role assignment', async () => {
    const user = userEvent.setup()
    const session = await makeAuthedSession([
      'user:read',
      'user:create',
      'user:update',
      'user:assign',
      'user:status',
      'user:reset-password',
      'role:read',
      'permission:read',
    ])

    const requestSpy = vi
      .spyOn(apiClient, 'request')
      .mockImplementation(async (path: string, init?: { method?: string }) => {
        if (path === '/identity/roles') {
          return {
            roles: [
              {
                id: 'r-qa',
                business_number: 'ROL-0002',
                name: 'qa_architect',
                display_name: '测试架构师',
                description: null,
                builtin: false,
                enabled: true,
                created_at: '2026-10-01T00:00:00Z',
                permissions: ['user:read'],
                user_count: 1,
                permission_count: 1,
              },
            ],
            permissions: ['user:read'],
            protected_permissions: [],
            stats: { total: 1, enabled: 1, builtin: 0 },
            total: 1,
            limit: 20,
            offset: 0,
          }
        }
        if (path.startsWith('/identity/users?')) {
          return {
            items: [
              {
                id: 'u-2',
                business_number: 'USR-0002',
                username: 'lin.cheng',
                display_name: '林澄',
                enabled: true,
                created_at: '2026-10-04T14:20:00Z',
                roles: [],
              },
            ],
            total: 1,
            limit: 20,
            offset: 0,
          }
        }
        if (path === '/identity/users/u-2') {
          return {
            id: 'u-2',
            business_number: 'USR-0002',
            username: 'lin.cheng',
            display_name: '林澄',
            enabled: true,
            created_at: '2026-10-04T14:20:00Z',
            roles: [],
          }
        }
        if (path === '/identity/users/u-2/logins') {
          return [{ occurred_at: '2026-12-10T09:00:00Z', success: true }]
        }
        if (path === '/identity/members/u-2/roles' && init?.method === 'PUT') {
          return undefined
        }
        return {}
      })

    render(
      <ThemeProvider>
        <ToastProvider>
          <AuthProvider session={session}>
            <MemoryRouter initialEntries={['/app/settings/users']}>
              <Routes>
                <Route
                  path="/app/settings/users"
                  element={<UserManagementPage />}
                />
              </Routes>
            </MemoryRouter>
          </AuthProvider>
        </ToastProvider>
      </ThemeProvider>,
    )

    expect(await screen.findByText('林澄')).not.toBeNull()
    expect(screen.getByText('USR-0002')).not.toBeNull()

    await user.click(screen.getByText('林澄'))
    expect(await screen.findByRole('dialog')).not.toBeNull()

    const roleChip = await screen.findByRole('button', { name: '测试架构师' })
    await user.click(roleChip)
    expect(requestSpy).toHaveBeenCalledWith(
      '/identity/members/u-2/roles',
      expect.objectContaining({
        method: 'PUT',
        body: { roles: ['r-qa'] },
      }),
    )

    await user.click(screen.getByRole('button', { name: '新建用户' }))
    expect(screen.getByRole('heading', { name: '新建用户' })).not.toBeNull()
  })

  it('renders roles cards, switches to list view, and opens role permission matrix drawer', async () => {
    const user = userEvent.setup()
    const session = await makeAuthedSession([
      'role:read',
      'role:create',
      'role:update',
      'role:delete',
      'permission:read',
    ])

    vi.spyOn(apiClient, 'request').mockImplementation(async (path: string) => {
      if (path.startsWith('/identity/roles?')) {
        return {
          roles: [
            {
              id: 'r-admin',
              business_number: 'ROL-0001',
              name: 'platform_admin',
              display_name: '平台管理员',
              description: '平台治理角色',
              builtin: true,
              enabled: true,
              created_at: '2026-09-12T00:00:00Z',
              permissions: ['user:read', 'role:read'],
              user_count: 2,
              permission_count: 2,
            },
          ],
          permissions: ['user:read', 'role:read'],
          protected_permissions: ['role:read'],
          stats: { total: 1, enabled: 1, builtin: 1 },
          total: 1,
          limit: 24,
          offset: 0,
        }
      }
      if (path === '/identity/permissions') {
        return [
          {
            code: 'user:read',
            name: '查看用户',
            module: 'identity',
            description: '查看用户目录',
            protected: false,
            role_count: 1,
          },
          {
            code: 'role:read',
            name: '查看角色',
            module: 'identity',
            description: '查看角色目录',
            protected: true,
            role_count: 1,
          },
        ]
      }
      if (path === '/identity/roles/r-admin/users') {
        return [
          {
            id: 'u-1',
            business_number: 'USR-0001',
            username: 'admin',
            display_name: '系统管理员',
            enabled: true,
          },
        ]
      }
      return {}
    })

    render(
      <ThemeProvider>
        <ToastProvider>
          <AuthProvider session={session}>
            <MemoryRouter initialEntries={['/app/settings/roles']}>
              <Routes>
                <Route path="/app/settings/roles" element={<RolesPage />} />
              </Routes>
            </MemoryRouter>
          </AuthProvider>
        </ToastProvider>
      </ThemeProvider>,
    )

    expect(await screen.findByText('平台管理员')).not.toBeNull()

    await user.click(screen.getByRole('tab', { name: '列表' }))
    expect(screen.getByRole('columnheader', { name: '角色' })).not.toBeNull()

    await user.click(screen.getByText('平台管理员'))
    expect(await screen.findByText('权限矩阵')).not.toBeNull()
    expect(await screen.findByText('系统管理员')).not.toBeNull()
  })

  it('renders permissions atlas and opens associated roles drawer', async () => {
    const user = userEvent.setup()
    const session = await makeAuthedSession(['permission:read', 'role:read'])

    vi.spyOn(apiClient, 'request').mockImplementation(async (path: string) => {
      if (path === '/identity/permissions') {
        return [
          {
            code: 'ai:run:submit',
            name: '发起 AI 测试运行',
            module: 'ai',
            description: '触发自动化用例执行',
            protected: false,
            role_count: 1,
          },
        ]
      }
      if (path === '/identity/permissions/ai%3Arun%3Asubmit') {
        return {
          permission: {
            code: 'ai:run:submit',
            name: '发起 AI 测试运行',
            module: 'ai',
            description: '触发自动化用例执行',
            protected: false,
            role_count: 1,
          },
          roles: [
            {
              id: 'r-ai',
              name: 'ai_engineer',
              display_name: 'AI 测试工程师',
              builtin: false,
              enabled: true,
            },
          ],
        }
      }
      return {}
    })

    render(
      <ThemeProvider>
        <ToastProvider>
          <AuthProvider session={session}>
            <MemoryRouter initialEntries={['/app/settings/permissions']}>
              <Routes>
                <Route
                  path="/app/settings/permissions"
                  element={<PermissionsPage />}
                />
              </Routes>
            </MemoryRouter>
          </AuthProvider>
        </ToastProvider>
      </ThemeProvider>,
    )

    expect(await screen.findByText('发起 AI 测试运行')).not.toBeNull()
    await user.click(screen.getByText('发起 AI 测试运行'))
    expect(await screen.findByText('AI 测试工程师')).not.toBeNull()
  })

  it('validates and submits account recovery form', async () => {
    const user = userEvent.setup()
    const requestSpy = vi
      .spyOn(apiClient, 'request')
      .mockResolvedValue(undefined)

    render(
      <ThemeProvider>
        <MemoryRouter initialEntries={['/recover?username=lin.cheng']}>
          <Routes>
            <Route path="/recover" element={<AccountRecoveryPage />} />
          </Routes>
        </MemoryRouter>
      </ThemeProvider>,
    )

    const validCode = 'a'.repeat(64)
    await user.type(screen.getByLabelText('一次性恢复码'), validCode)
    await user.type(
      screen.getByLabelText('新密码（至少 15 位）'),
      'VerixSecurePassword2026!',
    )
    await user.type(
      screen.getByLabelText('确认新密码'),
      'VerixSecurePassword2026!',
    )
    await user.click(screen.getByRole('button', { name: '确认设置' }))

    expect(await screen.findByText(/密码已设置/)).not.toBeNull()
    expect(requestSpy).toHaveBeenCalledWith(
      '/identity/recover',
      expect.objectContaining({
        method: 'POST',
      }),
    )
  })

  it('resolves breadcrumbs for nested access routes instead of falling back to home', () => {
    const groups = buildNavigation({
      id: 'u-admin',
      username: 'admin',
      is_admin: true,
      permissions: ['user:read', 'role:read', 'permission:read'],
    })

    const usersMatch = findNavigationItem('/app/settings/users', groups)
    expect(usersMatch?.group.label).toBe('系统管理')
    expect(usersMatch?.item.label).toBe('用户与权限')
    expect(usersMatch?.page?.label).toBe('用户管理')

    const rolesMatch = findNavigationItem('/app/settings/roles', groups)
    expect(rolesMatch?.page?.label).toBe('角色管理')

    const homeMatch = findNavigationItem('/app', groups)
    expect(homeMatch?.item.label).toBe('首页')
    expect(homeMatch?.page).toBeUndefined()
  })
})
