import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { ThemeProvider, ToastProvider } from '@/design-system'
import {
  buildNavigation,
  findNavigationItem,
} from '@/layouts/app-shell/navigation'
import { AiOverviewPage } from '@/modules/ai-hub/ai-overview-page'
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
          permissions: [
            'ai:resource:read',
            'ai:resource:write',
            'ai:asset:read',
            'ai:run:read',
          ],
        },
      }),
      logout: vi.fn().mockResolvedValue(undefined),
    },
  })
  await session.initialize()
  return session
}

describe('VERIX Atelier Global AI Hub Overview', () => {
  afterEach(() => {
    vi.restoreAllMocks()
    window.localStorage.clear()
  })

  it('aggregates global models, assets, and runs across projects without project switcher chrome', async () => {
    const user = userEvent.setup()
    const session = await makeAuthedSession()
    const nowIso = new Date().toISOString()

    const spy = vi
      .spyOn(apiClient, 'request')
      .mockImplementation(async (path: string, init?: { method?: string }) => {
        if (path === '/projects') {
          return [
            {
              id: 'p1',
              business_number: 'PRJ-01',
              name: 'A',
              description: null,
              created_at: nowIso,
            },
            {
              id: 'p2',
              business_number: 'PRJ-02',
              name: 'B',
              description: null,
              created_at: nowIso,
            },
          ]
        }
        if (path === '/ai/resources?project_id=p1&type=model_provider') {
          return [
            {
              id: 'res-1',
              business_number: 'RES-0001',
              project_id: 'p1',
              owner_id: 'u-1',
              type: 'model_provider',
              name: 'Gemini 主通道',
              description: null,
              config: { provider: 'google', model: 'gemini-2.5-pro' },
              enabled: true,
              created_at: nowIso,
              updated_at: nowIso,
            },
          ]
        }
        if (path === '/ai/resources?project_id=p2&type=model_provider') {
          return []
        }
        if (
          path === '/ai/resources/res-1/test?project_id=p1' &&
          init?.method === 'POST'
        ) {
          return { ok: true, latency_ms: 320 }
        }
        if (path === '/ai/assets?project_id=p1') {
          return [
            {
              id: 'a-1',
              business_number: 'AST-0001',
              project_id: 'p1',
              owner_id: 'u-1',
              type: 'agent',
              name: '边界用例智能体',
              description: '推导接口边界用例',
              tags: {},
              status: 'published',
              enabled: true,
              config: { model: 'gemini-2.5-pro' },
              created_at: nowIso,
              updated_at: nowIso,
            },
          ]
        }
        if (path === '/ai/assets?project_id=p2') {
          return [
            {
              id: 'a-2',
              business_number: 'AST-0002',
              project_id: 'p2',
              owner_id: 'u-1',
              type: 'tool',
              name: 'HTTP 契约探针',
              description: null,
              tags: {},
              status: 'draft',
              enabled: true,
              config: {},
              created_at: nowIso,
              updated_at: nowIso,
            },
          ]
        }
        if (path === '/ai/runs?project_id=p1') {
          return [
            {
              id: 'r-1',
              business_number: 'RUN-0001',
              project_id: 'p1',
              actor_id: 'u-1',
              capability_id: 'cap-1',
              capability_version: 1,
              provider: 'agno',
              status: 'succeeded',
              input: {},
              output: { ok: true },
              error_code: null,
              error_message: null,
              usage: { duration_ms: 1400 },
              trace_id: null,
              task_run_id: null,
              idempotency_key: null,
              created_at: nowIso,
              updated_at: nowIso,
            },
          ]
        }
        if (path === '/ai/runs?project_id=p2') {
          return []
        }
        return {}
      })

    render(
      <ThemeProvider>
        <ToastProvider>
          <AuthProvider session={session}>
            <MemoryRouter initialEntries={['/app/ai']}>
              <Routes>
                <Route path="/app/ai" element={<AiOverviewPage />} />
              </Routes>
            </MemoryRouter>
          </AuthProvider>
        </ToastProvider>
      </ThemeProvider>,
    )

    expect(await screen.findByText('边界用例智能体')).not.toBeNull()
    expect(screen.getByText('HTTP 契约探针')).not.toBeNull()
    expect(screen.getByText('RUN-0001')).not.toBeNull()

    // Filter by tool
    await user.click(screen.getByRole('tab', { name: '工具' }))
    expect(screen.queryByText('边界用例智能体')).toBeNull()
    expect(screen.getByText('HTTP 契约探针')).not.toBeNull()

    // Test model connectivity
    await user.click(screen.getByRole('button', { name: '测试' }))
    expect(spy).toHaveBeenCalledWith(
      '/ai/resources/res-1/test?project_id=p1',
      expect.objectContaining({ method: 'POST' }),
    )

    // Open run detail drawer
    await user.click(screen.getByText('RUN-0001'))
    expect(await screen.findByText('输出与使用量')).not.toBeNull()
  })

  it('shows LLM onboarding alert when no models are configured and resolves navigation breadcrumb', async () => {
    const session = await makeAuthedSession()
    const nowIso = new Date().toISOString()

    vi.spyOn(apiClient, 'request').mockImplementation(async (path: string) => {
      if (path === '/projects') {
        return [
          {
            id: 'p1',
            business_number: 'PRJ-01',
            name: '默认',
            description: null,
            created_at: nowIso,
          },
        ]
      }
      return []
    })

    render(
      <ThemeProvider>
        <ToastProvider>
          <AuthProvider session={session}>
            <MemoryRouter initialEntries={['/app/ai']}>
              <Routes>
                <Route path="/app/ai" element={<AiOverviewPage />} />
              </Routes>
            </MemoryRouter>
          </AuthProvider>
        </ToastProvider>
      </ThemeProvider>,
    )

    expect(await screen.findByText('待配置 LLM')).not.toBeNull()

    const groups = buildNavigation({
      id: 'u-1',
      username: 'lin.cheng',
      is_admin: true,
      permissions: ['ai:asset:read'],
    })
    const match = findNavigationItem('/app/ai', groups)
    expect(match?.group.label).toBe('工作空间')
    expect(match?.item.label).toBe('AI Hub')
  })
})
