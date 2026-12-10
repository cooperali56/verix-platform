import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'

import { ThemeProvider } from '@/design-system'
import { AuthProvider, createAuthSession } from '@/modules/auth'
import { LoginPage } from '@/pages/login-page/login-page'

function renderLogin(loginImpl = vi.fn()) {
  const session = createAuthSession({
    api: {
      login: loginImpl,
      refresh: vi.fn().mockRejectedValue(new Error('anonymous')),
      logout: vi.fn().mockResolvedValue(undefined),
    },
  })
  return render(
    <ThemeProvider>
      <AuthProvider session={session}>
        <MemoryRouter initialEntries={['/login']}>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/app" element={<div>HOME_OK</div>} />
          </Routes>
        </MemoryRouter>
      </AuthProvider>
    </ThemeProvider>,
  )
}

describe('VERIX Atelier LoginPage', () => {
  it('validates empty fields and signs in via auth session', async () => {
    const user = userEvent.setup()
    const loginMock = vi.fn().mockResolvedValue({
      access_token: 'tok',
      token_type: 'bearer',
      expires_in: 900,
      user: {
        id: 'u1',
        username: 'cooper',
        status: 'active',
        roles: ['super_admin'],
        permissions: ['project:read'],
      },
    })

    renderLogin(loginMock)
    await user.click(screen.getByRole('button', { name: '登录' }))
    expect(screen.getByRole('alert').textContent).toContain(
      '请输入用户名和密码',
    )

    await user.type(screen.getByLabelText('用户名'), 'cooper')
    await user.type(screen.getByLabelText('密码'), 'secret-pass')
    await user.click(screen.getByRole('button', { name: '登录' }))

    expect(loginMock).toHaveBeenCalledWith({
      username: 'cooper',
      password: 'secret-pass',
    })
    expect(await screen.findByText('HOME_OK')).not.toBeNull()
  })
})
