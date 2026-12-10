import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { ThemeProvider, ToastProvider } from '@/design-system'
import { AppShell } from '@/layouts/app-shell/app-shell'
import { clearSharedProfile } from '@/modules/account/api'
import { AuthProvider, createAuthSession } from '@/modules/auth'
import { HomePage } from '@/modules/home/home-page'
import { apiClient } from '@/shared/api'

describe('VERIX Atelier AppShell and HomePage', () => {
  afterEach(() => {
    vi.restoreAllMocks()
    clearSharedProfile()
    window.localStorage.clear()
  })

  it('renders left floating sidebar, real home metrics, health card, projects, and audit activity', async () => {
    const user = userEvent.setup()
    const authUser = {
      id: 'usr-1',
      username: 'cooper',
      status: 'active' as const,
      roles: ['super_admin'],
      permissions: ['project:read', 'task:read', 'system:read', 'audit:read'],
    }
    const session = createAuthSession({
      api: {
        login: vi.fn(),
        refresh: vi.fn().mockResolvedValue({
          access_token: 'tok',
          token_type: 'bearer',
          expires_in: 900,
          user: authUser,
        }),
        logout: vi.fn().mockResolvedValue(undefined),
      },
    })
    await session.initialize()

    vi.spyOn(apiClient, 'request').mockImplementation(async (path: string) => {
      if (path === '/identity/profile') {
        return {
          id: 'usr-1',
          username: 'cooper',
          display_name: 'Cooper',
        }
      }
      if (path === '/projects') {
        return [
          {
            id: 'p1',
            business_number: 'PRJ-01',
            name: '订单风控引擎',
            description: null,
            created_at: new Date().toISOString(),
          },
          {
            id: 'p2',
            business_number: 'PRJ-02',
            name: '支付网关验收',
            description: null,
            created_at: new Date().toISOString(),
          },
        ]
      }
      if (path.startsWith('/tasks')) {
        return {
          items: [
            {
              id: 't1',
              kind: 'maintenance.health',
              status: 'running',
              actor_id: 'usr-1',
              updated_at: new Date().toISOString(),
            },
            {
              id: 't2',
              kind: 'maintenance.sessions',
              status: 'succeeded',
              actor_id: 'usr-1',
              updated_at: new Date().toISOString(),
            },
          ],
          total: 2,
          limit: 100,
          offset: 0,
        }
      }
      if (path === '/system/health') {
        return {
          status: 'ready',
          dependencies: { postgres: true, redis: true, rabbitmq: true },
        }
      }
      if (path.startsWith('/audit/events')) {
        return {
          items: [
            {
              id: 'ev1',
              category: 'login',
              action: 'auth.login',
              outcome: 'success',
              occurred_at: new Date().toISOString(),
            },
          ],
          total: 1,
          limit: 5,
          offset: 0,
        }
      }
      return {}
    })

    render(
      <ThemeProvider>
        <ToastProvider>
          <AuthProvider session={session}>
            <MemoryRouter initialEntries={['/app']}>
              <Routes>
                <Route path="/app" element={<AppShell />}>
                  <Route index element={<HomePage />} />
                </Route>
              </Routes>
            </MemoryRouter>
          </AuthProvider>
        </ToastProvider>
      </ThemeProvider>,
    )

    expect(
      await screen.findByRole('heading', { name: /欢迎回来，Cooper/ }),
    ).not.toBeNull()
    expect(await screen.findByText('订单风控引擎')).not.toBeNull()
    expect(await screen.findByText('PostgreSQL')).not.toBeNull()
    expect(await screen.findByText('账号登录')).not.toBeNull()

    // Collapse sidebar
    const collapseBtn = screen.getByRole('button', { name: '折叠侧边栏' })
    await user.click(collapseBtn)
    expect(screen.getByRole('button', { name: '展开侧边栏' })).not.toBeNull()

    // Open command palette
    await user.click(screen.getByRole('button', { name: /搜索或跳转/ }))
    expect(screen.getByRole('dialog', { name: '搜索或跳转' })).not.toBeNull()
  })
})
