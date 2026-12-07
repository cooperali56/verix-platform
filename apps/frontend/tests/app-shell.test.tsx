import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'

import { ThemeProvider } from '@/design-system'
import { AppShell } from '@/layouts/app-shell/app-shell'
import { ModuleLayout } from '@/layouts/app-shell/module-layout'
import { AuthProvider, RequireAuth } from '@/modules/auth'
import type { AuthApi, AuthGrant } from '@/modules/auth/api'
import { createAuthSession } from '@/modules/auth/session'

const adminGrant: AuthGrant = {
  access_token: 'access-token',
  expires_in: 300,
  user: {
    id: '019a0000-0000-7000-8000-000000000001',
    username: 'admin',
    is_admin: true,
    permissions: [],
  },
}

const grant: AuthGrant = {
  access_token: 'access-token',
  expires_in: 300,
  user: {
    id: '019a0000-0000-7000-8000-000000000001',
    username: 'operator',
    is_admin: false,
    permissions: [],
  },
}

function apiWith(overrides: Partial<AuthApi> = {}): AuthApi {
  return {
    login: vi.fn(),
    refresh: vi.fn().mockResolvedValue(grant),
    logout: vi.fn().mockResolvedValue(undefined),
    ...overrides,
  } as AuthApi
}

function renderShell(api: AuthApi = apiWith()) {
  render(
    <ThemeProvider>
      <AuthProvider session={createAuthSession({ api })}>
        <MemoryRouter initialEntries={['/app']}>
          <Routes>
            <Route
              path="/app"
              element={
                <RequireAuth>
                  <AppShell contextPanel={<div>上下文内容</div>} />
                </RequireAuth>
              }
            >
              <Route index element={<div>首页内容</div>} />
            </Route>
            <Route path="/login" element={<div>登录占位</div>} />
          </Routes>
        </MemoryRouter>
      </AuthProvider>
    </ThemeProvider>,
  )
}

describe('module navigation', () => {
  it('renders one module tab for the current module and the page outlet', async () => {
    const api = apiWith({
      refresh: vi.fn().mockResolvedValue(adminGrant),
    })
    render(
      <ThemeProvider>
        <AuthProvider session={createAuthSession({ api })}>
          <MemoryRouter initialEntries={['/app/settings/users']}>
            <Routes>
              <Route
                path="/app/settings"
                element={<ModuleLayout moduleId="settings" />}
              >
                <Route path="users" element={<div>用户管理内容</div>} />
              </Route>
            </Routes>
          </MemoryRouter>
        </AuthProvider>
      </ThemeProvider>,
    )
    expect(await screen.findByText('用户管理内容')).not.toBeNull()
    expect(
      screen.getByRole('navigation', { name: '用户与权限模块导航' }),
    ).not.toBeNull()
    expect(
      screen
        .getByRole('link', { name: '用户管理' })
        .getAttribute('aria-current'),
    ).toBe('page')
  })
})

describe('AppShell', () => {
  it('renders sidebar, breadcrumbs, context panel and home outlet', async () => {
    renderShell()

    expect(await screen.findByText('首页内容')).not.toBeNull()
    expect(
      screen.getByRole('navigation', { name: '工作区导航' }),
    ).not.toBeNull()
    expect(screen.getByRole('link', { name: '首页' })).not.toBeNull()
    expect(
      screen.getByRole('navigation', { name: '面包屑' }).textContent,
    ).toContain('首页')
    expect(
      screen.getByRole('complementary', { name: '上下文面板' }).textContent,
    ).toContain('上下文内容')
  })

  it('collapses and expands the sidebar and persists the preference', async () => {
    const user = userEvent.setup()
    renderShell()
    await screen.findByText('首页内容')

    await user.click(screen.getByRole('button', { name: '折叠侧边栏' }))
    await waitFor(() =>
      expect(window.localStorage.getItem('verix-sidebar-collapsed')).toBe('1'),
    )
    expect(screen.getByRole('button', { name: '展开侧边栏' })).not.toBeNull()

    await user.click(screen.getByRole('button', { name: '展开侧边栏' }))
    await waitFor(() =>
      expect(window.localStorage.getItem('verix-sidebar-collapsed')).toBe('0'),
    )
  })

  it('opens the account menu and signs out through the real session action', async () => {
    const user = userEvent.setup()
    const api = apiWith()
    renderShell(api)
    await screen.findByText('首页内容')

    await user.click(screen.getByRole('button', { name: '账号菜单' }))
    expect(screen.getByRole('menu', { name: '账号菜单' })).not.toBeNull()
    expect(screen.getByRole('menuitem', { name: '退出登录' })).not.toBeNull()

    await user.click(screen.getByRole('menuitem', { name: '退出登录' }))
    expect(api.logout).toHaveBeenCalledTimes(1)
    expect(await screen.findByText('登录占位')).not.toBeNull()
  })
})
