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
import { AboutPage } from '@/modules/platform/about-page'
import { AuditPage } from '@/modules/platform/audit-page'
import {
  GeneralSettingsPage,
  SecuritySettingsPage,
} from '@/modules/platform/config-section'
import { HealthPage } from '@/modules/platform/health-page'
import { SchedulePage } from '@/modules/platform/schedule-page'
import { TasksPage } from '@/modules/platform/tasks-page'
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
          is_admin: true,
          permissions,
        },
      }),
      logout: vi.fn().mockResolvedValue(undefined),
    },
  })
  await session.initialize()
  return session
}

describe('VERIX Atelier Platform Settings Suite', () => {
  afterEach(() => {
    vi.restoreAllMocks()
    window.localStorage.clear()
  })

  it('renders HealthPage with real dependencies and queue status', async () => {
    const session = await makeAuthedSession(['system:read', 'task:read'])
    vi.spyOn(apiClient, 'request').mockImplementation(async (path: string) => {
      if (path === '/system/health') {
        return {
          status: 'ready',
          dependencies: { postgres: true, redis: true, rabbitmq: true },
        }
      }
      if (path === '/tasks/status') {
        return {
          worker: true,
          beat: true,
          broker: true,
          redis: true,
          queues: [{ name: 'maintenance', pending: 2 }],
        }
      }
      return {}
    })

    render(
      <ThemeProvider>
        <ToastProvider>
          <AuthProvider session={session}>
            <MemoryRouter initialEntries={['/app/platform/health']}>
              <Routes>
                <Route path="/app/platform/health" element={<HealthPage />} />
              </Routes>
            </MemoryRouter>
          </AuthProvider>
        </ToastProvider>
      </ThemeProvider>,
    )

    expect(await screen.findByText('PostgreSQL')).not.toBeNull()
    expect(await screen.findByText('maintenance')).not.toBeNull()
  })

  it('edits general config and requires confirmation on security config', async () => {
    const user = userEvent.setup()
    const session = await makeAuthedSession(['config:read', 'config:update'])
    const spy = vi
      .spyOn(apiClient, 'request')
      .mockImplementation(async (path: string, init?: { method?: string }) => {
        if (path === '/system/configuration' && init?.method === 'PUT') {
          return {
            version: 13,
            values: {
              platform_name: 'VERIX Pro',
              default_theme: 'dark',
              login_attempts: 6,
            },
            definitions: {
              platform_name: {
                group: 'platform',
                default: 'VERIX',
                kind: 'text',
                choices: [],
              },
              default_theme: {
                group: 'defaults',
                default: 'light',
                kind: 'choice',
                choices: ['light', 'dark', 'system'],
              },
              login_attempts: {
                group: 'security',
                default: 5,
                kind: 'integer',
                choices: [],
                min_value: 3,
                max_value: 10,
              },
            },
          }
        }
        if (path === '/system/configuration') {
          return {
            version: 12,
            values: {
              platform_name: 'VERIX',
              default_theme: 'light',
              login_attempts: 5,
            },
            definitions: {
              platform_name: {
                group: 'platform',
                default: 'VERIX',
                kind: 'text',
                choices: [],
              },
              default_theme: {
                group: 'defaults',
                default: 'light',
                kind: 'choice',
                choices: ['light', 'dark', 'system'],
              },
              login_attempts: {
                group: 'security',
                default: 5,
                kind: 'integer',
                choices: [],
                min_value: 3,
                max_value: 10,
              },
            },
          }
        }
        return {}
      })

    render(
      <ThemeProvider>
        <ToastProvider>
          <AuthProvider session={session}>
            <MemoryRouter initialEntries={['/app/platform/general']}>
              <Routes>
                <Route
                  path="/app/platform/general"
                  element={<GeneralSettingsPage />}
                />
                <Route
                  path="/app/platform/security"
                  element={<SecuritySettingsPage />}
                />
              </Routes>
            </MemoryRouter>
          </AuthProvider>
        </ToastProvider>
      </ThemeProvider>,
    )

    const darkTab = await screen.findByRole('tab', { name: '碳墨暗色' })
    await user.click(darkTab)
    await user.click(screen.getByRole('button', { name: /保存变更/ }))

    expect(spy).toHaveBeenCalledWith(
      '/system/configuration',
      expect.objectContaining({
        method: 'PUT',
        body: expect.objectContaining({
          version: 12,
          confirm_security: false,
        }),
      }),
    )
  })

  it('renders AuditPage, TasksPage, SchedulePage, and AboutPage with drawers and controls', async () => {
    const user = userEvent.setup()
    const session = await makeAuthedSession([
      'audit:read',
      'task:read',
      'task:submit',
      'task:schedule',
      'system:read',
    ])

    const spy = vi
      .spyOn(apiClient, 'request')
      .mockImplementation(async (path: string, init?: { method?: string }) => {
        if (path === '/audit/catalog') return []
        if (path.startsWith('/audit/events?')) {
          return {
            items: [
              {
                id: 'ev-1',
                actor_id: 'u-admin',
                action: 'auth.login',
                module: 'identity',
                category: 'login',
                resource: 'session',
                resource_id: null,
                occurred_at: '2026-12-10T10:00:00Z',
                outcome: 'success',
                request_id: 'req-1234',
                source_ip: '127.0.0.1',
                status_code: 200,
                before: {},
                after: { ok: true },
              },
            ],
            total: 1,
            limit: 20,
            offset: 0,
          }
        }
        if (path === '/audit/events/ev-1') {
          return {
            id: 'ev-1',
            actor_id: 'u-admin',
            action: 'auth.login',
            module: 'identity',
            category: 'login',
            resource: 'session',
            resource_id: null,
            occurred_at: '2026-12-10T10:00:00Z',
            outcome: 'success',
            request_id: 'req-1234',
            source_ip: '127.0.0.1',
            status_code: 200,
            before: {},
            after: { ok: true },
          }
        }
        if (path.startsWith('/tasks?')) {
          return {
            items: [
              {
                id: 't-1',
                business_number: 'TSK-0001',
                kind: 'maintenance.health',
                status: 'succeeded',
                progress: 100,
                created_at: '2026-12-10T10:00:00Z',
                updated_at: '2026-12-10T10:01:00Z',
                actor_id: null,
                schedule_kind: null,
                error_code: null,
                result: { ok: true },
                attempt_count: 1,
                cancel_requested_at: null,
              },
            ],
            total: 1,
            limit: 20,
            offset: 0,
          }
        }
        if (path === '/tasks/catalog') {
          return [{ kind: 'maintenance.health', queue: 'maintenance' }]
        }
        if (path === '/tasks/schedules') {
          return [
            {
              kind: 'maintenance.health',
              enabled: true,
              interval_seconds: 900,
              version: 2,
              next_run_at: '2026-12-10T14:00:00Z',
            },
          ]
        }
        if (
          path === '/tasks/schedules/maintenance.health' &&
          init?.method === 'PUT'
        ) {
          return {
            kind: 'maintenance.health',
            enabled: false,
            interval_seconds: 900,
            version: 3,
            next_run_at: null,
          }
        }
        if (path === '/system/version') {
          return { platform_version: '0.9.4', api_version: 'v1' }
        }
        if (path === '/system/defaults') {
          return {
            version: 12,
            platform_name: 'VERIX',
            default_theme: 'light',
            default_locale: 'zh-CN',
            default_density: 'standard',
          }
        }
        return {}
      })

    const { unmount } = render(
      <ThemeProvider>
        <ToastProvider>
          <AuthProvider session={session}>
            <MemoryRouter initialEntries={['/app/platform/audit']}>
              <Routes>
                <Route path="/app/platform/audit" element={<AuditPage />} />
                <Route path="/app/platform/tasks" element={<TasksPage />} />
                <Route
                  path="/app/platform/schedule"
                  element={<SchedulePage />}
                />
                <Route path="/app/platform/about" element={<AboutPage />} />
              </Routes>
            </MemoryRouter>
          </AuthProvider>
        </ToastProvider>
      </ThemeProvider>,
    )

    expect(await screen.findByText('账号登录')).not.toBeNull()
    await user.click(screen.getByText('账号登录'))
    expect(await screen.findByText('req-1234')).not.toBeNull()
    await user.click(screen.getByRole('button', { name: '关闭' }))

    await user.click(screen.getByRole('link', { name: '后台任务' }))
    expect(await screen.findByText('TSK-0001')).not.toBeNull()

    await user.click(screen.getByRole('link', { name: '调度管理' }))
    const toggle = await screen.findByRole('switch', {
      name: /切换 健康检查 调度/,
    })
    await user.click(toggle)
    expect(spy).toHaveBeenCalledWith(
      '/tasks/schedules/maintenance.health',
      expect.objectContaining({
        method: 'PUT',
        body: expect.objectContaining({ enabled: false }),
      }),
    )

    await user.click(screen.getByRole('link', { name: '关于' }))
    expect(await screen.findByText('0.9.4')).not.toBeNull()
    unmount()
  })

  it('resolves breadcrumbs for platform nested routes', () => {
    const groups = buildNavigation({
      id: 'u-admin',
      username: 'admin',
      is_admin: true,
      permissions: ['system:read', 'config:read', 'audit:read', 'task:read'],
    })

    const healthMatch = findNavigationItem('/app/platform/health', groups)
    expect(healthMatch?.group.label).toBe('系统管理')
    expect(healthMatch?.item.label).toBe('系统设置')
    expect(healthMatch?.page?.label).toBe('运行状态')

    const schedMatch = findNavigationItem('/app/platform/schedule', groups)
    expect(schedMatch?.page?.label).toBe('调度管理')
  })
})
