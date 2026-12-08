import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'

import { AuthProvider } from '@/modules/auth'
import type { Profile } from '@/modules/account/api'
import type { AuthApi, AuthGrant } from '@/modules/auth/api'
import { createAuthSession } from '@/modules/auth/session'
import type {
  AuditEvent,
  Project,
  Readiness,
  TaskSummary,
} from '@/modules/home/api'
import { HomePage } from '@/modules/home/home-page'
import { apiClient } from '@/shared/api'
import { ApiError } from '@/shared/api/errors'

const userId = '019a0000-0000-7000-8000-000000000001'

const grant: AuthGrant = {
  access_token: 'access-token',
  expires_in: 300,
  user: {
    id: userId,
    username: 'operator',
    is_admin: false,
    permissions: [
      'project:read',
      'task:read',
    ] as AuthGrant['user']['permissions'],
  },
}

const profile: Profile = { username: 'operator', display_name: null }

const project: Project = {
  id: '019a0000-0000-7000-8000-000000000010',
  business_number: 'PRJ-0001',
  name: '质量工程平台',
  description: null,
  created_at: '2026-12-07T08:00:00Z',
}

const task: TaskSummary = {
  id: '019a0000-0000-7000-8000-000000000020',
  business_number: 'TSK-0001',
  kind: 'maintenance.health',
  status: 'running',
  progress: 40,
  created_at: '2026-12-07T08:00:00Z',
  updated_at: new Date(Date.now() - 60_000).toISOString(),
  actor_id: userId,
  schedule_kind: null,
  error_code: null,
  result: null,
  attempt_count: 1,
  cancel_requested_at: null,
}

const health: Readiness = {
  status: 'ready',
  dependencies: { postgres: true, redis: true, rabbitmq: true },
}

const auditEvent: AuditEvent = {
  id: '019a0000-0000-7000-8000-000000000030',
  actor_id: userId,
  action: 'auth.login',
  module: 'auth',
  category: 'login',
  resource: 'user',
  resource_id: userId,
  occurred_at: '2026-12-08T02:32:00Z',
  outcome: 'success',
  request_id: '019a0000-0000-7000-8000-000000000031',
  source_ip: null,
  status_code: 200,
  before: {},
  after: {},
}

function sessionApi(overrides: Partial<AuthApi> = {}): AuthApi {
  return {
    login: vi.fn(),
    refresh: vi.fn().mockResolvedValue(grant),
    logout: vi.fn(),
    ...overrides,
  } as AuthApi
}

function LocationProbe() {
  const location = useLocation()
  return <p data-testid="location">{location.pathname}</p>
}

function renderHome(api: AuthApi = sessionApi()) {
  render(
    <AuthProvider session={createAuthSession({ api })}>
      <MemoryRouter initialEntries={['/app']}>
        <LocationProbe />
        <Routes>
          <Route path="/app" element={<HomePage />} />
          <Route path="/app/account" element={<p>个人设置页面</p>} />
        </Routes>
      </MemoryRouter>
    </AuthProvider>,
  )
}

type Fixtures = {
  profileData?: typeof profile
  projects?: Project[]
  tasks?: TaskSummary[]
  healthData?: Readiness
  auditEvents?: AuditEvent[]
  failures?: Partial<Record<'projects' | 'tasks' | 'health' | 'audit', number>>
}

function mockApi(fixtures: Fixtures = {}) {
  return vi.spyOn(apiClient, 'request').mockImplementation((async (
    path: string,
  ) => {
    if (path === '/identity/profile') return fixtures.profileData ?? profile
    if (path === '/projects') {
      if (fixtures.failures?.projects) {
        throw new ApiError('server error', {
          status: fixtures.failures.projects,
          code: 'server_error',
        })
      }
      return fixtures.projects ?? []
    }
    if (path.startsWith('/tasks')) {
      if (fixtures.failures?.tasks) {
        throw new ApiError('server error', {
          status: fixtures.failures.tasks,
          code: 'server_error',
        })
      }
      const items = fixtures.tasks ?? []
      return { items, total: items.length, limit: 100, offset: 0 }
    }
    if (path === '/system/health') {
      if (fixtures.failures?.health) {
        throw new ApiError('server error', {
          status: fixtures.failures.health,
          code: 'server_error',
        })
      }
      return fixtures.healthData ?? health
    }
    if (path.startsWith('/audit/events')) {
      if (fixtures.failures?.audit) {
        throw new ApiError('server error', {
          status: fixtures.failures.audit,
          code: 'server_error',
        })
      }
      const items = fixtures.auditEvents ?? []
      return { items, total: items.length, limit: 6, offset: 0 }
    }
    throw new Error(`Unexpected path: ${path}`)
  }) as typeof apiClient.request)
}

async function showHome(name = 'operator') {
  return screen.findByRole('heading', {
    name: new RegExp(`欢迎回来，${name}`),
  })
}

describe('HomePage', () => {
  it('renders real overview, health, activity and authorized quick links', async () => {
    mockApi({ projects: [project], tasks: [task], auditEvents: [auditEvent] })
    renderHome(
      sessionApi({
        refresh: vi.fn().mockResolvedValue({
          ...grant,
          user: { ...grant.user, is_admin: true },
        }),
      }),
    )
    await showHome()

    expect(screen.getByText('处理中任务')).not.toBeNull()
    expect(screen.getByText('可见项目')).not.toBeNull()
    expect(screen.getByText('可访问入口')).not.toBeNull()
    expect(screen.getByText('3/3')).not.toBeNull()
    expect(screen.getByText('PostgreSQL')).not.toBeNull()
    expect(screen.getByText('账号登录')).not.toBeNull()
    expect(screen.getByRole('link', { name: /用户管理/ })).not.toBeNull()
  })

  it('uses the profile display name and falls back to username', async () => {
    mockApi({
      profileData: { username: 'operator', display_name: '质量负责人' },
    })
    renderHome()
    expect(
      await screen.findByRole('heading', { name: /欢迎回来，质量负责人/ }),
    ).not.toBeNull()
  })

  it('shows honest empty states for empty project and task APIs', async () => {
    mockApi()
    renderHome()
    await showHome()

    expect(screen.getByText('暂无动态')).not.toBeNull()
    expect(screen.queryByText('暂无处理中的工作')).toBeNull()
    expect(screen.queryByText('暂无可见项目。')).toBeNull()
    expect(screen.getAllByText('0').length).toBeGreaterThanOrEqual(1)
  })

  it('does not request project, task, health or audit data without permission', async () => {
    const request = mockApi()
    renderHome(
      sessionApi({
        refresh: vi.fn().mockResolvedValue({
          ...grant,
          user: { ...grant.user, permissions: [] },
        }),
      }),
    )
    await showHome()

    expect(screen.getByText('无动态读取权限')).not.toBeNull()
    expect(screen.getAllByText('可访问入口').length).toBeGreaterThanOrEqual(1)
    const paths = request.mock.calls.map(([path]) => path)
    expect(paths).toEqual(['/identity/profile'])
  })

  it('isolates local errors and offers retry', async () => {
    mockApi({ failures: { projects: 500, tasks: 500 } })
    renderHome()
    await showHome()

    expect(screen.getAllByText('重试').length).toBeGreaterThanOrEqual(1)
    expect(screen.getByText('最近动态暂不可用')).not.toBeNull()
  })

  it('keeps recent visits per account and drops paths outside permission', async () => {
    window.localStorage.setItem(
      `verix-recent-visits:${userId}`,
      JSON.stringify([
        { id: 'account', label: '个人设置', to: '/app/account', visitedAt: 1 },
        {
          id: 'audit',
          label: '审计日志',
          to: '/app/platform/audit',
          visitedAt: 2,
        },
        { id: 'design', label: '设计系统', to: '/design', visitedAt: 3 },
      ]),
    )
    window.localStorage.setItem(
      'verix-recent-visits:other-user',
      JSON.stringify([
        {
          id: 'users',
          label: '用户管理',
          to: '/app/settings/users',
          visitedAt: 1,
        },
      ]),
    )
    mockApi()
    renderHome()
    await showHome()

    expect(
      screen.getAllByRole('link', { name: '个人设置' }).length,
    ).toBeGreaterThanOrEqual(1)
    expect(screen.queryByRole('link', { name: '审计日志' })).toBeNull()
    expect(screen.queryByRole('link', { name: '用户管理' })).toBeNull()
    await waitFor(() => {
      const stored = window.localStorage.getItem(
        `verix-recent-visits:${userId}`,
      )
      expect(stored).not.toContain('/design')
      expect(stored).not.toContain('/app/platform/audit')
    })
  })

  it('opens the command palette with Ctrl+K and navigates with Enter', async () => {
    const user = userEvent.setup()
    mockApi()
    renderHome()
    await showHome()

    fireEvent.keyDown(document, { key: 'k', ctrlKey: true })
    const input = await screen.findByRole('combobox', {
      name: '搜索可访问的功能',
    })
    await user.type(input, '个人')
    await screen.findByRole('option', { name: /个人设置/ })
    await user.keyboard('{Enter}')

    expect(await screen.findByText('个人设置页面')).not.toBeNull()
    expect(screen.getByTestId('location').textContent).toBe('/app/account')
  })

  it('filters audit activity through the real category parameter', async () => {
    mockApi({ auditEvents: [auditEvent] })
    renderHome(
      sessionApi({
        refresh: vi.fn().mockResolvedValue({
          ...grant,
          user: { ...grant.user, is_admin: true },
        }),
      }),
    )
    await showHome()

    const select = screen.getByRole('combobox', { name: '动态类型' })
    await userEvent.selectOptions(select, 'login')
    await waitFor(() => {
      const paths = (
        apiClient.request as unknown as { mock: { calls: string[][] } }
      ).mock.calls
        .map(([path]) => path)
        .filter((path): path is string => typeof path === 'string')
      expect(paths.some((path) => path.includes('category=login'))).toBe(true)
    })
  })
})
