import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'

import { ThemeProvider } from '@/design-system'
import { AuthProvider } from '@/modules/auth'
import type { AuthApi, AuthGrant } from '@/modules/auth/api'
import { createAuthSession } from '@/modules/auth/session'
import { LoginPage } from '@/pages/login-page/login-page'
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
    refresh: vi
      .fn()
      .mockRejectedValue(
        new ApiError('Unauthorized', { status: 401, code: 'unauthenticated' }),
      ),
    logout: vi.fn(),
    ...overrides,
  } as AuthApi
}

function renderLogin({
  api = apiWith(),
  entry = '/login',
}: {
  api?: AuthApi
  entry?: string | { pathname: string; state?: unknown }
} = {}) {
  const session = createAuthSession({ api })
  render(
    <ThemeProvider>
      <AuthProvider session={session}>
        <MemoryRouter initialEntries={[entry]}>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/app" element={<p>受保护入口</p>} />
            <Route path="/design" element={<p>设计系统预览</p>} />
          </Routes>
        </MemoryRouter>
      </AuthProvider>
    </ThemeProvider>,
  )
  return session
}

async function showForm() {
  await screen.findByRole('heading', { name: '欢迎回来。' })
}

describe('LoginPage', () => {
  it('validates empty fields and focuses the first invalid field', async () => {
    const user = userEvent.setup()
    const api = apiWith()
    renderLogin({ api })
    await showForm()

    await user.click(screen.getByRole('button', { name: '登录工作空间' }))

    expect(screen.getByText('请输入账号。')).not.toBeNull()
    expect(screen.getByText('请输入密码。')).not.toBeNull()
    expect(api.login).not.toHaveBeenCalled()
    expect(document.activeElement).toBe(screen.getByLabelText(/^账号/))
  })

  it('submits trimmed credentials with Enter and redirects to the protected entry', async () => {
    const user = userEvent.setup()
    const login = vi.fn().mockResolvedValue(grant)
    renderLogin({ api: apiWith({ login }) })
    await showForm()

    await user.type(screen.getByLabelText(/^账号/), ' operator ')
    await user.type(screen.getByLabelText(/^密码/), 'secret{enter}')

    expect(login).toHaveBeenCalledWith({
      username: 'operator',
      password: 'secret',
    })
    expect(await screen.findByText('受保护入口')).not.toBeNull()
  })

  it('toggles password visibility and keeps the login action keyboard accessible', async () => {
    const user = userEvent.setup()
    renderLogin()
    await showForm()

    const password = screen.getByLabelText(/^密码/) as HTMLInputElement
    await user.type(password, 'secret')
    expect(password.type).toBe('password')
    await user.click(screen.getByRole('button', { name: '显示密码' }))
    expect(password.type).toBe('text')
    await user.click(screen.getByRole('button', { name: '隐藏密码' }))
    expect(password.type).toBe('password')
  })

  it('prevents duplicate submissions while the first request is pending', async () => {
    const user = userEvent.setup()
    let resolveLogin: (value: AuthGrant) => void = () => undefined
    const login = vi.fn(
      () =>
        new Promise<AuthGrant>((resolve) => {
          resolveLogin = resolve
        }),
    )
    const api = apiWith({ login })
    renderLogin({ api })
    await showForm()

    await user.type(screen.getByLabelText(/^账号/), 'operator')
    await user.type(screen.getByLabelText(/^密码/), 'secret')
    const submit = screen.getByRole('button', { name: '登录工作空间' })
    await user.click(submit)
    await user.click(submit)

    expect(login).toHaveBeenCalledTimes(1)
    expect(
      screen
        .getByRole('button', { name: '正在验证' })
        .getAttribute('aria-busy'),
    ).toBe('true')

    resolveLogin(grant)
    expect(await screen.findByText('受保护入口')).not.toBeNull()
  })

  it.each([
    [
      new ApiError('Unauthorized', { status: 401, code: 'unauthenticated' }),
      '账号或密码不正确。',
    ],
    [
      new ApiError('offline', { code: 'network' }),
      '网络连接失败，请检查网络后重试。',
    ],
    [new ApiError('timeout', { code: 'timeout' }), '请求超时，请稍后重试。'],
    [
      new ApiError('service unavailable', {
        status: 503,
        code: 'server_error',
      }),
      '登录服务暂时不可用，请稍后重试。',
    ],
  ])(
    'maps login failures without leaking account existence: %s',
    async (error, message) => {
      const user = userEvent.setup()
      const login = vi.fn().mockRejectedValue(error)
      renderLogin({ api: apiWith({ login }) })
      await showForm()

      await user.type(screen.getByLabelText(/^账号/), 'operator')
      await user.type(screen.getByLabelText(/^密码/), 'wrong')
      await user.click(screen.getByRole('button', { name: '登录工作空间' }))

      expect(await screen.findByText(message)).not.toBeNull()
      expect(screen.getByRole('alert').textContent).toContain('登录失败')
    },
  )

  it('shows the expired-session message and keeps the form available', async () => {
    renderLogin({ entry: { pathname: '/login', state: { expired: true } } })
    await showForm()

    expect(await screen.findByText('登录状态已失效')).not.toBeNull()
  })

  it('redirects an already authenticated visitor away from the login page', async () => {
    renderLogin({
      api: apiWith({ refresh: vi.fn().mockResolvedValue(grant) }),
    })

    expect(await screen.findByText('受保护入口')).not.toBeNull()
    expect(screen.queryByRole('heading', { name: '欢迎回来。' })).toBeNull()
  })

  it('rejects an external next target and uses the protected entry', async () => {
    const user = userEvent.setup()
    const login = vi.fn().mockResolvedValue(grant)
    renderLogin({
      api: apiWith({ login }),
      entry: '/login?next=https://evil.example',
    })
    await showForm()

    await user.type(screen.getByLabelText(/^账号/), 'operator')
    await user.type(screen.getByLabelText(/^密码/), 'secret')
    await user.click(screen.getByRole('button', { name: '登录工作空间' }))

    expect(await screen.findByText('受保护入口')).not.toBeNull()
  })

  it('applies and persists the theme from the auth layout', async () => {
    const user = userEvent.setup()
    renderLogin()
    await showForm()

    await user.click(screen.getByRole('button', { name: '切换到浅色主题' }))
    expect(document.documentElement.dataset.theme).toBe('light')
    expect(window.localStorage.getItem('verix-theme')).toBe('light')
  })

  it('clears field validation as the user edits the field', async () => {
    const user = userEvent.setup()
    renderLogin()
    await showForm()

    await user.click(screen.getByRole('button', { name: '登录工作空间' }))
    expect(screen.getByText('请输入账号。')).not.toBeNull()
    await user.type(screen.getByLabelText(/^账号/), 'operator')
    await waitFor(() => expect(screen.queryByText('请输入账号。')).toBeNull())
  })

  it('switches the conceptual phase without claiming live data', async () => {
    const user = userEvent.setup()
    renderLogin()
    await showForm()

    const design = screen.getByRole('button', { name: /02 \/ DESIGN/ })
    expect(design.getAttribute('aria-pressed')).toBe('false')
    await user.click(design)

    expect(design.getAttribute('aria-pressed')).toBe('true')
    expect(
      screen.getByText('把验证目标组织成可执行、可复用的测试设计。'),
    ).not.toBeNull()
    expect(screen.getByRole('img', { name: /非实时运行数据/ })).not.toBeNull()
  })

  it('pauses ambient motion on request and reflects the pressed state', async () => {
    const user = userEvent.setup()
    renderLogin()
    await showForm()

    const toggle = screen.getByRole('button', { name: '减少动效' })
    expect(toggle.getAttribute('aria-pressed')).toBe('false')
    await user.click(toggle)

    expect(toggle.getAttribute('aria-pressed')).toBe('true')
    expect(toggle.getAttribute('aria-label')).toBe('恢复动效')
    expect(
      screen
        .getByRole('img', { name: /软件验证流程概念图/ })
        .getAttribute('data-motion'),
    ).toBe('off')
  })

  it('opens real access help, traps focus and restores the trigger', async () => {
    const user = userEvent.setup()
    renderLogin()
    await showForm()

    const trigger = screen.getByRole('button', { name: '登录遇到问题？' })
    await user.click(trigger)

    expect(screen.getByRole('dialog', { name: '无法登录？' })).not.toBeNull()
    expect(screen.getByText(/一次性设置凭据/)).not.toBeNull()
    expect(document.activeElement).toBe(
      screen.getByRole('button', { name: '关闭' }),
    )

    await user.tab()
    expect(document.activeElement).toBe(
      screen.getByRole('button', { name: '关闭' }),
    )

    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).toBeNull()
    await waitFor(() => expect(document.activeElement).toBe(trigger))
  })
})
