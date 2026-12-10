import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'

import { AuthProvider } from '@/modules/auth'
import type { AuthApi, AuthGrant } from '@/modules/auth/api'
import { createAuthSession } from '@/modules/auth/session'
import { AiHubWorkspacePage } from '@/modules/ai-hub/ai-hub-workspace-page'
import type {
  AiAsset,
  AiBuilderWorkspace,
  AiProject,
  AiRun,
} from '@/modules/ai-hub/api'
import { readSelectedProject } from '@/modules/ai-hub/project-selection'
import { apiClient } from '@/shared/api'
import { ApiError } from '@/shared/api/errors'

const userId = '019a0000-0000-7000-8000-000000000001'

const projectOne: AiProject = {
  id: '019a0000-0000-7000-8000-000000000010',
  business_number: 'PRJ-0001',
  name: '质量工程平台',
  description: null,
  created_at: '2026-12-09T08:00:00Z',
}

const projectTwo: AiProject = {
  id: '019a0000-0000-7000-8000-000000000011',
  business_number: 'PRJ-0002',
  name: '接口测试平台',
  description: null,
  created_at: '2026-12-09T09:00:00Z',
}

const workspace: AiBuilderWorkspace = {
  workspace_id: '019a0000-0000-7000-8000-000000000020',
  business_number: 'WSP-000001',
  project_id: projectOne.id,
  owner_id: userId,
  name: 'API 测试专家构建',
  description: null,
  status: 'active',
  created_at: '2026-12-09T08:10:00Z',
  updated_at: '2026-12-09T09:10:00Z',
  archived_at: null,
}

const run: AiRun = {
  id: '019a0000-0000-7000-8000-000000000030',
  business_number: 'AIR-000128',
  project_id: projectOne.id,
  actor_id: userId,
  capability_id: '019a0000-0000-7000-8000-000000000040',
  capability_version: 2,
  provider: 'agno',
  status: 'succeeded',
  input: {},
  output: null,
  error_code: null,
  error_message: null,
  usage: { duration_ms: 2100 },
  trace_id: null,
  task_run_id: null,
  idempotency_key: null,
  created_at: '2026-12-09T09:20:00Z',
  updated_at: '2026-12-09T09:21:00Z',
}

const asset: AiAsset = {
  id: '019a0000-0000-7000-8000-000000000050',
  business_number: 'AST-000001',
  project_id: projectOne.id,
  owner_id: userId,
  type: 'agent',
  name: 'Test Design Agent',
  description: null,
  tags: {},
  status: 'draft',
  enabled: true,
  config: {},
  created_at: '2026-12-09T08:20:00Z',
  updated_at: '2026-12-09T09:30:00Z',
}

const grant: AuthGrant = {
  access_token: 'access-token',
  expires_in: 300,
  user: {
    id: userId,
    username: 'operator',
    is_admin: false,
    permissions: [
      'project:read',
      'ai:builder:use',
      'ai:run:read',
      'ai:asset:read',
      'ai:capability:read',
      'ai:run:submit',
    ] as AuthGrant['user']['permissions'],
  },
}

function sessionApi(next: AuthGrant = grant): AuthApi {
  return {
    login: vi.fn(),
    refresh: vi.fn().mockResolvedValue(next),
    logout: vi.fn(),
  } as AuthApi
}

function renderPage(api: AuthApi = sessionApi()) {
  render(
    <AuthProvider session={createAuthSession({ api })}>
      <MemoryRouter initialEntries={['/app/ai']}>
        <Routes>
          <Route path="/app/ai" element={<AiHubWorkspacePage />} />
        </Routes>
      </MemoryRouter>
    </AuthProvider>,
  )
}

type Fixtures = {
  projects?: AiProject[]
  workspaces?: AiBuilderWorkspace[]
  runs?: AiRun[]
  assets?: AiAsset[]
  failures?: Partial<Record<'workspaces' | 'runs' | 'assets', number>>
}

function mockApi(fixtures: Fixtures = {}) {
  return vi.spyOn(apiClient, 'request').mockImplementation((async (
    path: string,
  ) => {
    if (path === '/projects') return fixtures.projects ?? [projectOne]
    if (path.startsWith('/ai/builder/workspaces')) {
      if (fixtures.failures?.workspaces) {
        throw new ApiError('forbidden', {
          status: fixtures.failures.workspaces,
          code: 'forbidden',
        })
      }
      return fixtures.workspaces ?? [workspace]
    }
    if (path.startsWith('/ai/runs')) {
      if (fixtures.failures?.runs) {
        throw new ApiError('server error', {
          status: fixtures.failures.runs,
          code: 'server_error',
        })
      }
      return fixtures.runs ?? [run]
    }
    if (path.startsWith('/ai/assets')) {
      if (fixtures.failures?.assets) {
        throw new ApiError('forbidden', {
          status: fixtures.failures.assets,
          code: 'forbidden',
        })
      }
      return fixtures.assets ?? [asset]
    }
    throw new Error(`Unexpected request ${path}`)
  }) as typeof apiClient.request)
}

describe('AI Hub workspace page', () => {
  it('defaults to use AI, preserves intent across mode switches and prefills examples', async () => {
    mockApi()
    const user = userEvent.setup()
    renderPage()

    expect(await screen.findByText('AI Workspace')).not.toBeNull()
    const useMode = screen.getByRole('button', { name: '使用 AI' })
    expect(useMode.getAttribute('aria-pressed')).toBe('true')
    expect(screen.getByText('能力目录接口尚未接入')).not.toBeNull()
    expect(await screen.findByText('API 测试专家构建')).not.toBeNull()
    expect(await screen.findByText('Run AIR-000128')).not.toBeNull()
    expect(await screen.findByText('Test Design Agent')).not.toBeNull()

    const intent = screen.getByLabelText('任务描述')
    await user.type(intent, '为登录生成边界值用例')
    await user.click(screen.getByRole('button', { name: '创建 AI' }))

    expect(
      screen
        .getByRole('button', { name: '创建 AI' })
        .getAttribute('aria-pressed'),
    ).toBe('true')
    expect(
      (screen.getByLabelText('构建需求') as HTMLTextAreaElement).value,
    ).toBe('为登录生成边界值用例')
    expect(
      (
        screen.getByRole('button', {
          name: '进入 Builder Studio',
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(false)
    expect(
      screen.getByText(
        '进入真实 Builder Studio；需求仅预填，由你确认后才会发送。',
      ),
    ).not.toBeNull()

    await user.click(screen.getByRole('button', { name: '使用 AI' }))
    expect(
      (screen.getByLabelText('任务描述') as HTMLTextAreaElement).value,
    ).toBe('为登录生成边界值用例')

    await user.click(
      screen.getByRole('button', { name: '为登录功能生成边界值测试用例' }),
    )
    expect(
      (screen.getByLabelText('任务描述') as HTMLTextAreaElement).value,
    ).toBe('为登录功能生成边界值测试用例')
  })

  it('keeps other recent blocks usable when one block is forbidden', async () => {
    mockApi({ failures: { workspaces: 403 } })
    renderPage()

    expect(await screen.findByText('无权限查看最近构建')).not.toBeNull()
    expect(screen.getByText('Test Design Agent')).not.toBeNull()
    expect(screen.getByText('Run AIR-000128')).not.toBeNull()
  })

  it('switches project, clears the draft and persists the selection', async () => {
    const requested: string[] = []
    vi.spyOn(apiClient, 'request').mockImplementation((async (path: string) => {
      requested.push(path)
      if (path === '/projects') return [projectOne, projectTwo]
      if (path.startsWith('/ai/builder/workspaces')) {
        return path.includes(projectTwo.id)
          ? [
              {
                ...workspace,
                workspace_id: '019a0000-0000-7000-8000-000000000021',
                name: '接口测试构建',
              },
            ]
          : [workspace]
      }
      if (path.startsWith('/ai/runs')) return []
      if (path.startsWith('/ai/assets')) return []
      throw new Error(`Unexpected request ${path}`)
    }) as typeof apiClient.request)

    const user = userEvent.setup()
    renderPage()

    expect(await screen.findByText('API 测试专家构建')).not.toBeNull()
    await user.type(screen.getByLabelText('任务描述'), '会被清空的输入')
    await user.selectOptions(screen.getByLabelText('当前项目'), projectTwo.id)

    await waitFor(() => {
      expect(screen.getByText('接口测试构建')).not.toBeNull()
    })
    expect(
      (screen.getByLabelText('任务描述') as HTMLTextAreaElement).value,
    ).toBe('')
    expect(readSelectedProject(userId)).toBe(projectTwo.id)
    expect(requested.some((path) => path.includes(projectTwo.id))).toBe(true)
  })

  it('ignores a late response from the previous project after switching', async () => {
    let resolveOld: ((value: AiBuilderWorkspace[]) => void) | undefined
    const oldRequest = new Promise<AiBuilderWorkspace[]>((resolve) => {
      resolveOld = resolve
    })
    vi.spyOn(apiClient, 'request').mockImplementation((async (path: string) => {
      if (path === '/projects') return [projectOne, projectTwo]
      if (path.startsWith('/ai/builder/workspaces')) {
        if (path.includes(projectOne.id)) return oldRequest
        return [
          {
            ...workspace,
            workspace_id: '019a0000-0000-7000-8000-000000000022',
            project_id: projectTwo.id,
            name: '新项目构建',
          },
        ]
      }
      if (path.startsWith('/ai/runs')) return []
      if (path.startsWith('/ai/assets')) return []
      throw new Error(`Unexpected request ${path}`)
    }) as typeof apiClient.request)

    const user = userEvent.setup()
    renderPage()

    await screen.findByText('AI Workspace')
    await user.selectOptions(screen.getByLabelText('当前项目'), projectTwo.id)
    expect(await screen.findByText('新项目构建')).not.toBeNull()

    resolveOld?.([workspace])
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(screen.queryByText('API 测试专家构建')).toBeNull()
  })

  it('marks read-only access without hiding the hub', async () => {
    vi.spyOn(apiClient, 'request').mockImplementation((async (path: string) => {
      if (path === '/projects') return [projectOne]
      if (path.startsWith('/ai/runs')) return []
      throw new Error(`Unexpected request ${path}`)
    }) as typeof apiClient.request)

    renderPage(
      sessionApi({
        ...grant,
        user: {
          ...grant.user,
          permissions: [
            'project:read',
            'ai:run:read',
          ] as AuthGrant['user']['permissions'],
        },
      }),
    )

    expect(await screen.findByText('AI Workspace')).not.toBeNull()
    expect(
      (screen.getByRole('button', { name: '使用 AI' }) as HTMLButtonElement)
        .disabled,
    ).toBe(true)
    expect(
      (screen.getByRole('button', { name: '创建 AI' }) as HTMLButtonElement)
        .disabled,
    ).toBe(true)
    expect(screen.getByText('无权限查看最近构建')).not.toBeNull()
    expect(screen.getByText('无权限查看最近编辑')).not.toBeNull()
    expect(screen.getByText('无权限查看 AI 能力')).not.toBeNull()
  })
})
