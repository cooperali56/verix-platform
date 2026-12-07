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
      await screen.findByRole('heading', { name: /你好，operator/ }),
    ).not.toBeNull()
    expect(await screen.findByText('质量工程平台')).not.toBeNull()
    expect(
      (await screen.findAllByText('健康检查')).length,
    ).toBeGreaterThanOrEqual(1)
    expect(screen.getByText('运行中')).not.toBeNull()
  })

  it('shows honest empty states when the APIs return no data', async () => {
    mockResources([], [])
    renderHome()

    expect(await screen.findByText('暂无可见项目。')).not.toBeNull()
    expect(await screen.findByText('暂无处理中的工作')).not.toBeNull()
    expect(await screen.findByText('暂无工作记录')).not.toBeNull()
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

    expect(await screen.findByText('无权限查看工作列表')).not.toBeNull()
    expect(await screen.findByText(/当前账号无项目读取权限/)).not.toBeNull()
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

    expect(await screen.findByText('工作列表暂不可用')).not.toBeNull()
    expect(await screen.findByText('工作动态暂不可用')).not.toBeNull()
  })

  it('does not surface development tools in the formal recent visits', async () => {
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

    expect(await screen.findByText('暂无最近访问')).not.toBeNull()
    expect(screen.queryByRole('link', { name: '设计系统' })).toBeNull()
  })
})
