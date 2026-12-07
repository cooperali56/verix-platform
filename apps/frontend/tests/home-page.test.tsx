import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'

import { AuthProvider } from '@/modules/auth'
import type { AuthApi, AuthGrant } from '@/modules/auth/api'
import { createAuthSession } from '@/modules/auth/session'
import { HomePage } from '@/modules/home/home-page'
import type { Project, TaskSummary } from '@/modules/home/api'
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
  updated_at: '2026-12-07T08:05:00Z',
  actor_id: userId,
  schedule_kind: null,
  error_code: null,
  result: null,
  attempt_count: 1,
  cancel_requested_at: null,
}

function sessionApi(overrides: Partial<AuthApi> = {}): AuthApi {
  return {
    login: vi.fn(),
    refresh: vi.fn().mockResolvedValue(grant),
    logout: vi.fn(),
    ...overrides,
  } as AuthApi
}

function renderHome(api: AuthApi = sessionApi()) {
  render(
    <AuthProvider session={createAuthSession({ api })}>
      <MemoryRouter>
        <HomePage />
      </MemoryRouter>
    </AuthProvider>,
  )
}

function mockResources(projects: Project[], tasks: TaskSummary[]) {
  return vi.spyOn(apiClient, 'request').mockImplementation((async (
    path: string,
  ) => {
    if (path === '/projects') return projects
    if (path.startsWith('/tasks')) {
      return { items: tasks, total: tasks.length, limit: 100, offset: 0 }
    }
    throw new Error(`Unexpected path: ${path}`)
  }) as typeof apiClient.request)
}

describe('HomePage', () => {
  it('renders real projects and the current user active tasks', async () => {
    mockResources([project], [task])
    renderHome()

    expect(
      await screen.findByRole('heading', { name: '质量工程工作台' }),
    ).not.toBeNull()
    expect(screen.getByText(/你好，operator/)).not.toBeNull()
    expect(await screen.findByText('质量工程平台')).not.toBeNull()
    expect(await screen.findByText('健康检查')).not.toBeNull()
    expect(screen.getByText('运行中')).not.toBeNull()
  })

  it('shows honest empty states when the APIs return no data', async () => {
    mockResources([], [])
    renderHome()

    expect(await screen.findByText('暂无可见项目。')).not.toBeNull()
    expect(await screen.findByText('暂无待办')).not.toBeNull()
  })

  it('shows permission states without calling data APIs', async () => {
    const request = vi.spyOn(apiClient, 'request')
    renderHome(
      sessionApi({
        refresh: vi.fn().mockResolvedValue({
          ...grant,
          user: { ...grant.user, permissions: [] },
        }),
      }),
    )

    expect(await screen.findByText('无权限查看待办')).not.toBeNull()
    expect(
      await screen.findByText(/当前账号缺少 `project:read`/),
    ).not.toBeNull()
    expect(request).not.toHaveBeenCalled()
  })

  it('shows recoverable API errors', async () => {
    vi.spyOn(apiClient, 'request').mockImplementation((async (path: string) => {
      if (path === '/projects') {
        throw new ApiError('server error', {
          status: 500,
          code: 'server_error',
        })
      }
      throw new ApiError('server error', { status: 500, code: 'server_error' })
    }) as typeof apiClient.request)
    renderHome()

    expect(await screen.findByText('不可用')).not.toBeNull()
    expect(await screen.findByText('待办加载失败')).not.toBeNull()
  })

  it('shows a recent implemented page from local navigation history', async () => {
    window.localStorage.setItem(
      'verix-recent-visits',
      JSON.stringify([
        {
          id: 'design-system',
          label: '设计系统',
          to: '/design',
          visitedAt: Date.now(),
        },
      ]),
    )
    mockResources([], [])
    renderHome()

    expect(await screen.findByRole('link', { name: '设计系统' })).not.toBeNull()
  })
})
