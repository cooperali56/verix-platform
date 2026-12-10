import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { ThemeProvider, ToastProvider } from '@/design-system'
import {
  buildNavigation,
  findNavigationItem,
} from '@/layouts/app-shell/navigation'
import { AccountSettingsPage } from '@/modules/account/account-settings-page'
import { clearSharedProfile } from '@/modules/account/api'
import { AuthProvider, createAuthSession } from '@/modules/auth'
import { apiClient } from '@/shared/api'

async function makeAuthedSession() {
  const session = createAuthSession({
    api: {
      login: vi.fn(),
      refresh: vi.fn().mockResolvedValue({
        access_token: 'tok',
        token_type: 'bearer',
        expires_in: 900,
        user: {
          id: 'u-1',
          username: 'lin.cheng',
          is_admin: true,
          permissions: ['user:read', 'ai:run:submit', 'system:read'],
        },
      }),
      logout: vi.fn().mockResolvedValue(undefined),
    },
  })
  await session.initialize()
  return session
}

describe('VERIX Atelier AccountSettingsPage', () => {
  afterEach(() => {
    vi.restoreAllMocks()
    clearSharedProfile()
    window.localStorage.clear()
  })

  it('updates profile, changes password, revokes sessions, and switches theme', async () => {
    const user = userEvent.setup()
    const session = await makeAuthedSession()

    const spy = vi
      .spyOn(apiClient, 'request')
      .mockImplementation(async (path: string, init?: { method?: string }) => {
        if (path === '/identity/profile' && init?.method === 'PUT') {
          return { username: 'lin.cheng', display_name: '林澄 Pro' }
        }
        if (path === '/identity/profile') {
          return { username: 'lin.cheng', display_name: '林澄' }
        }
        if (path === '/identity/profile/password' && init?.method === 'PUT') {
          return undefined
        }
        if (
          path === '/identity/profile/sessions' &&
          init?.method === 'DELETE'
        ) {
          return undefined
        }
        if (
          path === '/identity/profile/sessions/sess-other-1' &&
          init?.method === 'DELETE'
        ) {
          return undefined
        }
        if (path === '/identity/profile/sessions') {
          return [
            {
              id: 'sess-current-1',
              created_at: '2026-12-10T09:00:00Z',
              expires_at: '2026-12-17T09:00:00Z',
              current: true,
            },
            {
              id: 'sess-other-1',
              created_at: '2026-12-09T09:00:00Z',
              expires_at: '2026-12-16T09:00:00Z',
              current: false,
            },
          ]
        }
        if (path === '/identity/profile/logins') {
          return [{ occurred_at: '2026-12-10T09:00:00Z', success: true }]
        }
        return {}
      })

    render(
      <ThemeProvider>
        <ToastProvider>
          <AuthProvider session={session}>
            <MemoryRouter initialEntries={['/app/account']}>
              <Routes>
                <Route path="/app/account" element={<AccountSettingsPage />} />
              </Routes>
            </MemoryRouter>
          </AuthProvider>
        </ToastProvider>
      </ThemeProvider>,
    )

    expect(await screen.findByRole('heading', { name: '林澄' })).not.toBeNull()

    // Profile update
    const displayInput = screen.getByLabelText('显示名称')
    await user.clear(displayInput)
    await user.type(displayInput, '林澄 Pro')
    await user.click(screen.getByRole('button', { name: '保存资料' }))
    expect(spy).toHaveBeenCalledWith(
      '/identity/profile',
      expect.objectContaining({
        method: 'PUT',
        body: { display_name: '林澄 Pro' },
      }),
    )

    // Password change
    await user.click(screen.getByRole('tab', { name: '密码与安全' }))
    await user.type(screen.getByLabelText('当前密码'), 'OldPassword12345!')
    await user.type(
      screen.getByLabelText('新密码（至少 15 位）'),
      'NewSecurePassword2026!',
    )
    await user.type(
      screen.getByLabelText('确认新密码'),
      'NewSecurePassword2026!',
    )
    await user.click(screen.getByRole('button', { name: '更新密码' }))
    expect(spy).toHaveBeenCalledWith(
      '/identity/profile/password',
      expect.objectContaining({ method: 'PUT' }),
    )

    // Sessions revoke
    await user.click(screen.getByRole('tab', { name: '登录会话' }))
    await user.click(await screen.findByRole('button', { name: '下线' }))
    expect(spy).toHaveBeenCalledWith(
      '/identity/profile/sessions/sess-other-1',
      expect.objectContaining({ method: 'DELETE' }),
    )

    // Theme preference
    await user.click(screen.getByRole('tab', { name: '界面偏好' }))
    await user.click(screen.getByRole('button', { name: /碳墨暗色/ }))
    expect(document.documentElement.dataset.theme).toBe('dark')
  })

  it('resolves breadcrumbs for /app/account', () => {
    const groups = buildNavigation({
      id: 'u-1',
      username: 'lin.cheng',
      is_admin: false,
      permissions: [],
    })
    const match = findNavigationItem('/app/account', groups)
    expect(match?.group.label).toBe('个人中心')
    expect(match?.item.label).toBe('个人设置')
  })
})
