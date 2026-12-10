import AxeBuilder from '@axe-core/playwright'
import { expect, type Page } from '@playwright/test'

import { test } from './fixtures'

const user = {
  id: 'ai-hub-user',
  username: 'operator',
  is_admin: false,
  permissions: [
    'project:read',
    'ai:builder:use',
    'ai:run:read',
    'ai:asset:read',
    'ai:capability:read',
    'ai:run:submit',
  ],
}

const projects = [
  {
    id: 'project-1',
    business_number: 'PRJ-0001',
    name: '质量工程平台',
    description: null,
    created_at: '2026-12-09T08:00:00Z',
  },
  {
    id: 'project-2',
    business_number: 'PRJ-0002',
    name: '接口测试平台',
    description: null,
    created_at: '2026-12-09T09:00:00Z',
  },
]

const workspaces = [
  {
    workspace_id: 'workspace-1',
    business_number: 'WSP-000001',
    project_id: 'project-1',
    owner_id: 'ai-hub-user',
    name: 'API 测试专家构建',
    description: null,
    status: 'active',
    created_at: '2026-12-09T08:10:00Z',
    updated_at: '2026-12-09T09:10:00Z',
    archived_at: null,
  },
  {
    workspace_id: 'workspace-2',
    business_number: 'WSP-000002',
    project_id: 'project-2',
    owner_id: 'ai-hub-user',
    name: '接口测试构建',
    description: null,
    status: 'active',
    created_at: '2026-12-09T09:10:00Z',
    updated_at: '2026-12-09T09:20:00Z',
    archived_at: null,
  },
]

const runs = [
  {
    id: 'run-1',
    business_number: 'AIR-000128',
    project_id: 'project-1',
    actor_id: 'ai-hub-user',
    capability_id: 'capability-1',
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
  },
]

const assets = [
  {
    id: 'asset-1',
    business_number: 'AST-000001',
    project_id: 'project-1',
    owner_id: 'ai-hub-user',
    type: 'agent',
    name: 'Test Design Agent',
    description: null,
    tags: {},
    status: 'draft',
    enabled: true,
    config: {},
    created_at: '2026-12-09T08:20:00Z',
    updated_at: '2026-12-09T09:30:00Z',
  },
]

type Fixture = {
  permissions?: string[]
  projectsStatus?: number
  workspaces?: typeof workspaces
  runs?: typeof runs
  assets?: typeof assets
  workspacesStatus?: number
  runsStatus?: number
  assetsStatus?: number
}

async function mockAiHub(page: Page, fixture: Fixture = {}) {
  await page.route('**/api/v1/**', (route) =>
    route.fulfill({
      status: 404,
      contentType: 'application/json',
      body: JSON.stringify({ code: 'not_found' }),
    }),
  )
  await page.route('**/api/v1/identity/refresh', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        access_token: 'ai-hub-fixture-token',
        expires_in: 300,
        user: { ...user, permissions: fixture.permissions ?? user.permissions },
      }),
    }),
  )
  await page.route('**/api/v1/identity/logout', (route) =>
    route.fulfill({ status: 204, body: '' }),
  )
  await page.route('**/api/v1/system/defaults', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        version: 1,
        platform_name: 'VERIX',
        default_theme: 'dark',
        default_locale: 'zh-CN',
        default_density: 'standard',
      }),
    }),
  )
  await page.route('**/api/v1/projects', (route) =>
    route.fulfill({
      status: fixture.projectsStatus ?? 200,
      contentType: 'application/json',
      body: JSON.stringify(
        fixture.projectsStatus ? { code: 'server_error' } : projects,
      ),
    }),
  )
  await page.route('**/api/v1/ai/builder/workspaces*', (route) =>
    route.fulfill({
      status: fixture.workspacesStatus ?? 200,
      contentType: 'application/json',
      body: JSON.stringify(
        fixture.workspacesStatus
          ? { code: 'forbidden' }
          : (fixture.workspaces ?? workspaces).filter((item) =>
              route.request().url().includes('project-1')
                ? item.project_id === 'project-1'
                : item.project_id === 'project-2',
            ),
      ),
    }),
  )
  await page.route('**/api/v1/ai/runs*', (route) =>
    route.fulfill({
      status: fixture.runsStatus ?? 200,
      contentType: 'application/json',
      body: JSON.stringify(
        fixture.runsStatus ? { code: 'server_error' } : (fixture.runs ?? runs),
      ),
    }),
  )
  await page.route('**/api/v1/ai/assets*', (route) =>
    route.fulfill({
      status: fixture.assetsStatus ?? 200,
      contentType: 'application/json',
      body: JSON.stringify(
        fixture.assetsStatus
          ? { code: 'forbidden' }
          : (fixture.assets ?? assets),
      ),
    }),
  )
}

test.describe('AI Hub overview', () => {
  test('shows the AI-first hero, real recent data and the explicit capability contract gate', async ({
    page,
  }) => {
    await mockAiHub(page)
    await page.goto('/app/ai')
    await expect(
      page.getByRole('heading', { name: 'AI Workspace' }),
    ).toBeVisible()
    await expect(page.getByRole('button', { name: '使用 AI' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    await expect(page.getByText('能力目录接口尚未接入')).toBeVisible()
    await expect(page.getByText('API 测试专家构建')).toBeVisible()
    await expect(page.getByText('Run AIR-000128')).toBeVisible()
    await expect(page.getByText('Test Design Agent')).toBeVisible()
    await expect(
      page.getByText(
        '能力目录与 Execution Studio 尚未交付，本页不会发起模拟执行。',
      ),
    ).toBeVisible()

    const intent = page.getByLabel('任务描述')
    await intent.fill('为登录生成边界值用例')
    await page.getByRole('button', { name: '创建 AI' }).click()
    await expect(page.getByLabel('构建需求')).toHaveValue(
      '为登录生成边界值用例',
    )
    await expect(
      page.getByRole('button', { name: '进入 Builder Studio' }),
    ).toBeEnabled()
    await expect(
      page.getByText(
        '进入真实 Builder Studio；需求仅预填，由你确认后才会发送。',
      ),
    ).toBeVisible()
    await page.getByRole('button', { name: '使用 AI' }).click()
    await expect(page.getByLabel('任务描述')).toHaveValue(
      '为登录生成边界值用例',
    )

    await page
      .getByRole('button', { name: '为登录功能生成边界值测试用例' })
      .click()
    await expect(page.getByLabel('任务描述')).toHaveValue(
      '为登录功能生成边界值测试用例',
    )

    const createMode = page.getByRole('button', { name: '创建 AI' })
    await createMode.focus()
    await page.keyboard.press('Enter')
    await expect(createMode).toHaveAttribute('aria-pressed', 'true')
    await expect(page.getByLabel('构建需求')).toHaveValue(
      '为登录功能生成边界值测试用例',
    )

    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    ).toBe(true)
  })

  test('keeps the other recent blocks available when one block is forbidden', async ({
    page,
  }) => {
    await mockAiHub(page, { workspacesStatus: 403 })
    await page.goto('/app/ai')
    await expect(page.getByText('无权限查看最近构建')).toBeVisible()
    await expect(page.getByText('Test Design Agent')).toBeVisible()
    await expect(page.getByText('Run AIR-000128')).toBeVisible()
  })

  test('switches projects, clears the draft and requests the new project', async ({
    page,
  }) => {
    await mockAiHub(page)
    await page.goto('/app/ai')
    await expect(page.getByText('API 测试专家构建')).toBeVisible()
    await page.getByLabel('任务描述').fill('切换项目前的输入')
    await page.getByLabel('当前项目').selectOption('project-2')
    await expect(page.getByText('接口测试构建')).toBeVisible()
    await expect(page.getByLabel('任务描述')).toHaveValue('')
    await expect(
      page.getByText('已切换到项目 接口测试平台，当前输入已清空。'),
    ).toBeVisible()
  })

  test('marks read-only accounts without hiding the hub', async ({ page }) => {
    await mockAiHub(page, { permissions: ['project:read', 'ai:run:read'] })
    await page.goto('/app/ai')
    await expect(page.getByRole('button', { name: '使用 AI' })).toBeDisabled()
    await expect(page.getByRole('button', { name: '创建 AI' })).toBeDisabled()
    await expect(page.getByText('无权限查看最近构建')).toBeVisible()
    await expect(page.getByText('无权限查看最近编辑')).toBeVisible()
    await expect(page.getByText('无权限查看 AI 能力')).toBeVisible()
  })

  test('renders first-use empty states independently', async ({ page }) => {
    await mockAiHub(page, { workspaces: [], runs: [], assets: [] })
    await page.goto('/app/ai')
    await expect(page.getByText('还没有构建工作空间')).toBeVisible()
    await expect(page.getByText('还没有执行记录')).toBeVisible()
    await expect(page.getByText('还没有 AI 资产')).toBeVisible()
  })

  test('shows a whole-page error when the project context fails', async ({
    page,
  }) => {
    await mockAiHub(page, { projectsStatus: 500 })
    await page.goto('/app/ai')
    await expect(page.getByText('项目上下文加载失败')).toBeVisible()
    await expect(page.getByRole('button', { name: '重新加载' })).toBeVisible()
  })

  test('keeps long names inside the card at 390px', async ({ page }) => {
    const longName =
      '超长名称验证：这是一个用于检查窄屏换行与横向溢出行为的构建工作空间名称'
    await mockAiHub(page, {
      workspaces: [
        {
          ...workspaces[0]!,
          name: longName,
        },
      ],
      runs: [],
      assets: [],
    })
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto('/app/ai')
    await expect(page.getByText(longName)).toBeVisible()
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    ).toBe(true)
  })

  test('dismisses the mobile hub navigation with Escape and restores focus', async ({
    page,
  }) => {
    await mockAiHub(page)
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto('/app/ai')
    const trigger = page.getByRole('button', { name: '打开 AI Hub 导航' })
    await trigger.click()
    await expect(page.locator('#ai-hub-navigation')).toHaveAttribute(
      'data-mobile-open',
      'true',
    )
    await page.keyboard.press('Escape')
    await expect(page.locator('#ai-hub-navigation')).not.toHaveAttribute(
      'data-mobile-open',
      'true',
    )
    await expect(trigger).toBeFocused()
  })

  test('has no WCAG A/AA violations in the main overview', async ({ page }) => {
    await mockAiHub(page)
    await page.goto('/app/ai')
    await expect(page.getByText('API 测试专家构建')).toBeVisible()
    const results = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa'])
      .analyze()
    expect(results.violations).toEqual([])
  })
})

const realUser = process.env.VERIX_REAL_AUTH_USER
const realPassword = process.env.VERIX_REAL_AUTH_PASSWORD

test.describe('AI Hub real API', () => {
  test.skip(
    !realUser || !realPassword || !process.env.VERIX_E2E_URL,
    'Requires a seeded VERIX stack (VERIX_E2E_URL + credentials).',
  )

  test('loads the authenticated project, recent objects and explicit capability gate', async ({
    page,
    baseURL,
  }) => {
    if (!realUser || !realPassword) throw new Error('Missing credentials')
    await page.goto('/login')
    await page.getByLabel(/^账号/).fill(realUser)
    await page.getByLabel(/^密码/).fill(realPassword)
    await page.getByRole('button', { name: '登录工作空间' }).click()
    await expect(page).toHaveURL(/\/app$/)

    const origin = baseURL ?? 'http://127.0.0.1:8080'
    const refresh = await page.request.post('/api/v1/identity/refresh', {
      headers: { Origin: origin, 'X-Verix-CSRF': '1' },
    })
    expect(refresh.ok()).toBe(true)
    const { access_token: token } = (await refresh.json()) as {
      access_token: string
    }
    const headers = { Authorization: `Bearer ${token}` }
    const projectsResponse = await page.request.get('/api/v1/projects', {
      headers,
    })
    const realProjects = (await projectsResponse.json()) as Array<{
      id: string
      name: string
    }>
    expect(realProjects.length).toBeGreaterThan(0)

    await page.goto('/app/ai')
    await expect(
      page.getByRole('heading', { name: 'AI Workspace' }),
    ).toBeVisible()
    await expect(page.getByText('能力目录接口尚未接入')).toBeVisible()
    const projectName = await page
      .locator('#ai-hub-project option:checked')
      .textContent()
    expect(projectName?.trim().length ?? 0).toBeGreaterThan(0)
    const selectedProjectId = await page.locator('#ai-hub-project').inputValue()

    const workspaces = (await (
      await page.request.get(
        `/api/v1/ai/builder/workspaces?project_id=${selectedProjectId}`,
        { headers },
      )
    ).json()) as Array<{ name: string }>
    if (workspaces[0]) {
      await expect(page.getByText(workspaces[0].name).first()).toBeVisible()
    }
    const runs = (await (
      await page.request.get(
        `/api/v1/ai/runs?project_id=${selectedProjectId}`,
        { headers },
      )
    ).json()) as Array<{ business_number: string }>
    if (runs[0]) {
      await expect(
        page.getByText(`Run ${runs[0].business_number}`).first(),
      ).toBeVisible()
    }
    const assets = (await (
      await page.request.get(
        `/api/v1/ai/assets?project_id=${selectedProjectId}`,
        { headers },
      )
    ).json()) as Array<{ name: string }>
    if (assets[0]) {
      await expect(page.getByText(assets[0].name).first()).toBeVisible()
    }

    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    ).toBe(true)
  })
})
