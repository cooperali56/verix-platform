import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { ThemeProvider } from '@/design-system'
import { AuthProvider } from '@/modules/auth'
import { createAuthSession } from '@/modules/auth/session'
import type { AuthApi } from '@/modules/auth/api'
import { FoundationPage } from '@/pages/foundation-page/foundation-page'
import { ApiError } from '@/shared/api/errors'

function anonymousSession() {
  const api = {
    login: vi.fn(),
    refresh: vi
      .fn()
      .mockRejectedValue(
        new ApiError('Unauthorized', { status: 401, code: 'unauthenticated' }),
      ),
    logout: vi.fn(),
  } as AuthApi
  return createAuthSession({ api })
}

describe('FoundationPage', () => {
  it('renders the Phase 01 baseline with real session state', async () => {
    render(
      <ThemeProvider>
        <AuthProvider session={anonymousSession()}>
          <FoundationPage />
        </AuthProvider>
      </ThemeProvider>,
    )

    expect(
      screen.getByRole('heading', { name: '前端工程基座已就绪' }),
    ).not.toBeNull()
    expect(await screen.findByText('未登录')).not.toBeNull()
    expect(
      screen.getAllByRole('button', { name: '切换到浅色主题' }).length,
    ).toBeGreaterThan(0)
  })
})
