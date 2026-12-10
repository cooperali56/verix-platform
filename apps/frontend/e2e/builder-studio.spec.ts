import AxeBuilder from '@axe-core/playwright'
import { expect, type Page } from '@playwright/test'

import { test } from './fixtures'

const userId = 'builder-user'
const project = {
  id: 'project-1',
  business_number: 'PRJ-0001',
  name: '质量工程平台',
  description: null,
  created_at: '2026-12-10T08:00:00Z',
}
const workspace = {
  workspace_id: 'workspace-1',
  business_number: 'WSP-000001',
  project_id: project.id,
  owner_id: userId,
  name: 'API 测试设计专家',
  description: 'Builder Studio E2E',
  status: 'active',
  created_at: '2026-12-10T08:10:00Z',
  updated_at: '2026-12-10T09:10:00Z',
  archived_at: null,
}
const project2 = {
  ...project,
  id: 'project-2',
  business_number: 'PRJ-0002',
  name: '空项目',
}
const workspace2 = {
  ...workspace,
  workspace_id: 'workspace-2',
  business_number: 'WSP-000002',
  name: '新的构建空间',
}
const agentAsset = {
  id: 'asset-1',
  business_number: 'AST-000001',
  project_id: project.id,
  owner_id: userId,
  type: 'agent',
  name: 'Test Design Agent',
  description: '测试设计 Agent',
  tags: {},
  status: 'draft',
  enabled: true,
  config: {
    instructions: '你是测试设计专家，请输出结构化测试用例。',
    model_resource_id: null,
    skills: [],
    tools: [],
    output_schema: {
      type: 'object',
      properties: { title: { type: 'string' } },
    },
  },
  created_at: '2026-12-10T08:20:00Z',
  updated_at: '2026-12-10T09:20:00Z',
}
const modelResource = {
  id: 'model-1',
  business_number: 'RES-000001',
  project_id: project.id,
  owner_id: userId,
  type: 'model_provider',
  name: '测试设计模型',
  description: null,
  config: {
    model: 'deepseek-chat',
    base_url: 'https://api.example.com',
    api_key_env: 'LLM_API_KEY',
  },
  enabled: true,
  created_at: '2026-12-10T08:00:00Z',
  updated_at: '2026-12-10T08:00:00Z',
}
const messages = [
  {
    id: 'message-1',
    role: 'user',
    content: '创建一个 API 测试设计 Agent，复用边界值分析 Skill。',
    builder_run_id: null,
    metadata: {},
    created_at: '2026-12-10T09:00:00Z',
  },
  {
    id: 'message-2',
    role: 'assistant',
    content: '已创建 Test Design Agent 草稿，正式版本保持不变。',
    builder_run_id: 'builder-run-1',
    metadata: { touched_assets: ['asset-1'], debug_runs: ['debug-run-1'] },
    created_at: '2026-12-10T09:01:00Z',
  },
]
const plannerPlan = {
  plan_id: 'plan-1',
  business_number: 'ABP-000001',
  capability_id: 'capability-1',
  status: 'ready',
  fingerprint: 'sha256:plan',
  plan: {
    capability_name: '测试设计专家',
    execution_type: 'agent',
    next_version: 2,
    asset_id: 'asset-1',
    dependencies: {
      skills: [{ asset_id: 'skill-1', name: 'boundary-analysis', version: 2 }],
      tools: [],
    },
    checks: [
      { check: 'asset_published', ok: true, detail: '资产已发布' },
      { check: 'quality_gate', ok: false, detail: '未配置质量策略' },
    ],
    required_actions: ['publish_asset:asset-1'],
    requires: ['ai:capability:publish'],
    note: '计划不包含授权，需用户确认。',
  },
  created_at: '2026-12-10T09:02:00Z',
}
const versions = [
  {
    id: 'version-3',
    asset_id: 'asset-1',
    version: 3,
    stage: 'draft',
    config_snapshot: agentAsset.config,
    notes: '当前草稿',
    created_at: '2026-12-10T09:20:00Z',
  },
  {
    id: 'version-2',
    asset_id: 'asset-1',
    version: 2,
    stage: 'published',
    config_snapshot: agentAsset.config,
    notes: '正式版本',
    created_at: '2026-12-10T08:30:00Z',
  },
]

const grant = {
  access_token: 'builder-token',
  expires_in: 300,
  user: {
    id: userId,
    username: 'operator',
    is_admin: true,
    permissions: [
      'project:read',
      'ai:builder:use',
      'ai:asset:read',
      'ai:asset:write',
      'ai:capability:read',
      'ai:capability:publish',
      'ai:resource:read',
      'ai:run:read',
      'ai:run:submit',
      'ai:run:cancel',
      'ai:quality:read',
    ],
  },
}

const sseBody = [
  'event: run.created',
  'id: 1',
  'data: {"run_id":"builder-run-1","seq":1,"type":"run.created","data":{"kind":"builder"}}',
  '',
  'event: run.started',
  'id: 2',
  'data: {"run_id":"builder-run-1","seq":2,"type":"run.started","data":{}}',
  '',
  'event: run.completed',
  'id: 3',
  'data: {"run_id":"builder-run-1","seq":3,"type":"run.completed","data":{"builder_run_id":"builder-run-1"}}',
  '',
  'event: stream.closed',
  'data: {"run_id":"builder-run-1","status":"succeeded"}',
  '',
  '',
].join('\n')

type Fixture = {
  workspacesStatus?: number
  detailStatus?: number
  assetsStatus?: number
  plans?: unknown[]
  messages?: unknown[]
  workspaces?: Array<typeof workspace>
  detailAssets?: Array<{ asset_id: string; role: string }>
  runs?: 'none' | 'builder' | 'failed'
}

async function mockBuilder(page: Page, fixture: Fixture = {}) {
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
      body: JSON.stringify(grant),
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
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify([project, project2]),
    }),
  )
  await page.route(/\/api\/v1\/ai\/builder\/workspaces\?/, (route) =>
    route.fulfill({
      status: fixture.workspacesStatus ?? 200,
      contentType: 'application/json',
      body: JSON.stringify(
        fixture.workspacesStatus
          ? { code: 'forbidden' }
          : (fixture.workspaces ?? [workspace]),
      ),
    }),
  )
  await page.route(
    /\/api\/v1\/ai\/builder\/workspaces\/workspace-1\?/,
    (route) =>
      route.fulfill({
        status: fixture.detailStatus ?? 200,
        contentType: 'application/json',
        body: JSON.stringify(
          fixture.detailStatus
            ? { code: 'forbidden' }
            : {
                workspace,
                assets: fixture.detailAssets ?? [
                  { asset_id: agentAsset.id, role: 'working' },
                ],
                messages: fixture.messages ?? messages,
                plans: fixture.plans ?? [plannerPlan],
              },
        ),
      }),
  )
  await page.route(/\/api\/v1\/ai\/assets\?/, (route) =>
    route.fulfill({
      status: fixture.assetsStatus ?? 200,
      contentType: 'application/json',
      body: JSON.stringify(
        fixture.assetsStatus ? { code: 'forbidden' } : [agentAsset],
      ),
    }),
  )
  await page.route(/\/api\/v1\/ai\/assets\/asset-1\/versions\?/, (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(versions),
    }),
  )
  await page.route(/\/api\/v1\/ai\/assets\/asset-1\/draft\?/, (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        id: 'version-4',
        asset_id: 'asset-1',
        version: 4,
        stage: 'draft',
        config_snapshot: agentAsset.config,
        notes: null,
        created_at: '2026-12-10T09:30:00Z',
      }),
    }),
  )
  await page.route(/\/api\/v1\/ai\/resources\?/, (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify([modelResource]),
    }),
  )
  await page.route(/\/api\/v1\/ai\/capabilities\/capability-1\?/, (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        id: 'capability-1',
        business_number: 'CAP-000001',
        project_id: project.id,
        owner_id: userId,
        name: '测试设计专家',
        description: '能力',
        execution_type: 'agent',
        input_schema: {},
        output_schema: {},
        asset_id: 'asset-1',
        status: 'published',
        enabled: true,
        created_at: '2026-12-10T08:00:00Z',
        updated_at: '2026-12-10T08:00:00Z',
      }),
    }),
  )
  await page.route(/\/api\/v1\/ai\/eval\/quality-policies\?/, (route) =>
    route.fulfill({
      status: 404,
      contentType: 'application/json',
      body: JSON.stringify({ code: 'not_found' }),
    }),
  )
  await page.route(/\/api\/v1\/ai\/builder\/workspaces$/, (route) =>
    route.fulfill({
      status: 201,
      contentType: 'application/json',
      body: JSON.stringify({
        ...workspace,
        workspace_id: 'workspace-2',
        business_number: 'WSP-000002',
        name: '新的构建空间',
      }),
    }),
  )
  await page.route(
    /\/api\/v1\/ai\/builder\/workspaces\/workspace-2\?/,
    (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          workspace: {
            ...workspace,
            workspace_id: 'workspace-2',
            business_number: 'WSP-000002',
            name: '新的构建空间',
          },
          assets: [],
          messages: [],
          plans: [],
        }),
      }),
  )
  await page.route(
    /\/api\/v1\/ai\/builder\/workspaces\/workspace-1\/messages\?/,
    (route) =>
      route.fulfill({
        status: 202,
        contentType: 'application/json',
        body: JSON.stringify({
          run_id: 'builder-run-1',
          business_number: 'ABR-000001',
          workspace_id: workspace.workspace_id,
          status: 'queued',
          task_run_id: 'task-1',
        }),
      }),
  )
  await page.route(/\/api\/v1\/ai\/builder\/runs\/builder-run-1\?/, (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        run_id: 'builder-run-1',
        business_number: 'ABR-000001',
        workspace_id: workspace.workspace_id,
        status: fixture.runs === 'failed' ? 'failed' : 'succeeded',
        summary: fixture.runs === 'failed' ? null : '已创建 Agent 草稿。',
        output: {
          touched_assets: ['asset-1'],
          debug_run_ids: ['debug-run-1'],
          draft_writes: 1,
        },
        error_code: fixture.runs === 'failed' ? 'builder_unavailable' : null,
        error_message:
          fixture.runs === 'failed' ? 'Builder 模型凭据不可用' : null,
        usage: {
          input_tokens: null,
          output_tokens: null,
          duration_ms: 1200,
          cost_known: false,
        },
        debug_run_ids: ['debug-run-1'],
        task_run_id: 'task-1',
        trace_id: 'builder-builder-run-1',
        created_at: '2026-12-10T09:00:00Z',
        updated_at: '2026-12-10T09:01:00Z',
      }),
    }),
  )
  await page.route(
    /\/api\/v1\/ai\/builder\/runs\/builder-run-1\/events\?/,
    (route) => {
      return route.fulfill({
        status: 200,
        contentType: 'text/event-stream',
        body: sseBody,
      })
    },
  )
  await page.route(/\/api\/v1\/ai\/runs\/debug-run-1\?/, (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        id: 'debug-run-1',
        business_number: 'AIR-000001',
        project_id: project.id,
        actor_id: userId,
        capability_id: 'capability-1',
        capability_version: 1,
        provider: 'agno',
        status: 'succeeded',
        input: { requirement: '登录' },
        output: { title: '登录边界值用例' },
        error_code: null,
        error_message: null,
        usage: {
          input_tokens: 10,
          output_tokens: 20,
          duration_ms: 800,
          cost_known: false,
        },
        trace_id: null,
        task_run_id: null,
        idempotency_key: null,
        created_at: '2026-12-10T09:02:00Z',
        updated_at: '2026-12-10T09:03:00Z',
      }),
    }),
  )
  await page.route(/\/api\/v1\/ai\/runs\/debug-run-1\/events\?/, (route) =>
    route.fulfill({
      status: 200,
      contentType: 'text/event-stream',
      body: [
        'event: run.completed',
        'id: 1',
        'data: {"run_id":"debug-run-1","seq":1,"type":"run.completed","data":{}}',
        '',
        'event: stream.closed',
        'data: {"run_id":"debug-run-1","status":"succeeded"}',
        '',
        '',
      ].join('\n'),
    }),
  )
}

test.describe('AI Builder Studio', () => {
  test('lists real workspaces and starts a Studio workspace', async ({
    page,
  }) => {
    await mockBuilder(page)
    await page.goto('/app/ai/workspaces')
    await expect(
      page.getByRole('heading', { name: 'My Workspaces' }),
    ).toBeVisible()
    await expect(page.getByText('API 测试设计专家')).toBeVisible()
    await page.getByText('API 测试设计专家').click()
    await expect(
      page.getByRole('heading', { name: 'API 测试设计专家' }),
    ).toBeVisible()
    await expect(page.getByText('构建对话')).toBeVisible()
    await expect(
      page.getByRole('heading', { name: 'Test Design Agent' }),
    ).toBeVisible()
  })

  test('keeps Build/Edit/Debug modes on the same workspace and edits a draft', async ({
    page,
  }) => {
    await mockBuilder(page)
    await page.goto('/app/ai/workspaces/workspace-1')
    await expect(
      page.getByRole('heading', { name: 'API 测试设计专家' }),
    ).toBeVisible()
    await expect(page.getByText('Builder · 已完成')).toBeVisible()
    await expect(
      page.getByRole('heading', { name: 'Test Design Agent' }),
    ).toBeVisible()

    const editMode = page.getByRole('button', { name: 'Edit 编辑' })
    await editMode.click()
    await expect(editMode).toHaveAttribute('aria-pressed', 'true')
    await expect(page.getByText('Agent 指令（必填）')).toBeVisible()
    await page.getByLabel('Agent 指令（必填）').fill('新的 Agent 指令')
    await expect(page.getByText('有未保存修改')).toBeVisible()
    await page.getByRole('button', { name: '保存草稿' }).click()
    await expect(page.getByText('草稿已保存')).toBeVisible()

    await page.getByRole('button', { name: 'Debug 调试' }).click()
    await expect(page.getByRole('button', { name: '收起调试台' })).toBeVisible()
    await expect(page.getByText('Builder Run ABR-000001')).toBeVisible()
    await page.getByRole('button', { name: '收起调试台' }).click()
    await expect(page.getByRole('button', { name: '展开调试台' })).toBeVisible()
  })

  test('sends a real Builder message and renders the SSE terminal state', async ({
    page,
  }) => {
    await mockBuilder(page)
    await page.goto('/app/ai/workspaces/workspace-1')
    await page.getByLabel('构建需求').fill('继续增加边界值字段')
    const sendButton = page.getByRole('button', { name: '发送' })
    await expect(sendButton).toBeEnabled()
    await sendButton.click({ timeout: 5000 })
    await expect(page.getByText(/Builder Run ABR-000001/)).toBeVisible()
    await expect(page.getByText(/终态：已完成/)).toBeVisible()
    await expect(page.getByRole('button', { name: '发送' })).toBeVisible()
  })

  test('shows the real release plan and quality policy status without fake publish', async ({
    page,
  }) => {
    await mockBuilder(page)
    await page.goto('/app/ai/workspaces/workspace-1')
    await page.getByRole('button', { name: '发布准备' }).click()
    await expect(
      page.getByRole('heading', { name: '发布准备 · Release Plan' }),
    ).toBeVisible()
    await expect(page.getByText('ABP-000001')).toBeVisible()
    await expect(page.getByText('asset_published')).toBeVisible()
    await expect(page.getByText('本页不提供正式发布按钮')).toBeVisible()
    await expect(
      page.getByText('当前 Capability 未配置质量策略；未配置不等于质量通过。'),
    ).toBeVisible()
  })

  test('marks a missing Builder model failure without inventing success', async ({
    page,
  }) => {
    await mockBuilder(page, { runs: 'failed' })
    await page.goto('/app/ai/workspaces/workspace-1')
    await page.getByRole('button', { name: 'Debug 调试' }).click()
    await expect(page.getByText('Builder Run ABR-000001')).toBeVisible()
    await page.getByText('Builder Run ABR-000001').click()
    await expect(page.getByText('builder_unavailable')).toBeVisible()
  })

  test('keeps 390px inside the viewport and exposes panel switching', async ({
    page,
  }) => {
    await mockBuilder(page)
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto('/app/ai/workspaces/workspace-1')
    await expect(
      page.getByRole('heading', { name: 'API 测试设计专家' }),
    ).toBeVisible()
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    ).toBe(true)
    await page.getByRole('button', { name: '资产', exact: true }).click()
    await expect(page.getByText('Agent 指令（必填）')).toBeVisible()
  })

  test('creates a real workspace through the form and prefills without sending', async ({
    page,
  }) => {
    await mockBuilder(page)
    await page.goto('/app/ai/workspaces/new')
    await expect(
      page.getByRole('heading', { name: '新建 AI 构建' }),
    ).toBeVisible()
    await page.getByLabel('工作空间名称').fill('新的构建空间')
    await page
      .getByLabel('初始构建需求（仅预填）')
      .fill('请创建一个测试设计 Agent')
    await page.getByRole('button', { name: '创建并进入 Studio' }).click()
    await expect(page).toHaveURL(/\/app\/ai\/workspaces\/workspace-2$/)
    await expect(
      page.getByRole('heading', { name: '新的构建空间' }),
    ).toBeVisible()
    await expect(page.getByLabel('构建需求')).toHaveValue(
      '请创建一个测试设计 Agent',
    )
  })

  test('protects unsaved draft edits when switching projects', async ({
    page,
  }) => {
    await mockBuilder(page, { workspaces: [workspace, workspace2] })
    await page.goto('/app/ai/workspaces/workspace-1')
    await page.getByRole('button', { name: 'Edit 编辑' }).click()
    await page.getByLabel('Agent 指令（必填）').fill('未保存的切换保护输入')
    await page
      .getByRole('combobox', { name: /当前项目/ })
      .selectOption('project-2')
    await expect(
      page.getByRole('heading', {
        name: '切换项目会清空当前工作空间和未保存草稿',
      }),
    ).toBeVisible()
    await page.getByRole('button', { name: '取消' }).click()
    await expect(page).toHaveURL(/\/app\/ai\/workspaces\/workspace-1$/)
    await expect(page.getByLabel('Agent 指令（必填）')).toHaveValue(
      '未保存的切换保护输入',
    )
  })

  test('detects a draft version change before saving and keeps local input', async ({
    page,
  }) => {
    await mockBuilder(page)
    let conflictOn = false
    await page.route(/\/api\/v1\/ai\/assets\/asset-1\/versions\?/, (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(
          conflictOn
            ? [
                {
                  ...versions[0],
                  id: 'version-4',
                  version: 4,
                  notes: '并发草稿',
                  created_at: '2026-12-10T09:40:00Z',
                },
                ...versions,
              ]
            : versions,
        ),
      }),
    )
    await page.goto('/app/ai/workspaces/workspace-1')
    await page.getByRole('button', { name: 'Edit 编辑' }).click()
    await page.getByLabel('Agent 指令（必填）').fill('并发冲突时保留的输入')
    conflictOn = true
    await page.getByRole('button', { name: '保存草稿' }).click()
    await expect(page.getByText('草稿版本冲突')).toBeVisible()
    await expect(page.getByLabel('Agent 指令（必填）')).toHaveValue(
      '并发冲突时保留的输入',
    )
    await expect(
      page.getByRole('button', { name: '重新加载服务器版本' }),
    ).toBeVisible()
  })

  test('renders an empty work set without hiding the conversation', async ({
    page,
  }) => {
    await mockBuilder(page, { detailAssets: [] })
    await page.goto('/app/ai/workspaces/workspace-1')
    await expect(page.getByText('工作集为空')).toBeVisible()
    await expect(page.getByText('构建对话')).toBeVisible()
  })

  test('shows a 403 without substituting empty workspace data', async ({
    page,
  }) => {
    await mockBuilder(page, { detailStatus: 403 })
    await page.goto('/app/ai/workspaces/workspace-1')
    await expect(
      page.getByRole('heading', { name: '无权访问此构建工作空间' }),
    ).toBeVisible()
  })

  test('has no WCAG A/AA violations on the Studio', async ({ page }) => {
    await mockBuilder(page)
    await page.goto('/app/ai/workspaces/workspace-1')
    await expect(
      page.getByRole('heading', { name: 'Test Design Agent' }),
    ).toBeVisible()
    const results = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa'])
      .analyze()
    expect(results.violations).toEqual([])
  })
})

const realUser = process.env.VERIX_REAL_AUTH_USER
const realPassword = process.env.VERIX_REAL_AUTH_PASSWORD

test.describe('AI Builder Studio real API', () => {
  test.skip(
    !realUser || !realPassword || !process.env.VERIX_E2E_URL,
    'Requires a seeded VERIX stack (VERIX_E2E_URL + credentials).',
  )

  test('creates no simulated build: real workspace, draft save, failure state, rename and archive', async ({
    page,
  }) => {
    test.setTimeout(120_000)
    if (!realUser || !realPassword) throw new Error('Missing credentials')
    await page.setViewportSize({ width: 1440, height: 1000 })
    await page.goto('/login')
    await page.getByLabel(/^账号/).fill(realUser)
    await page.getByLabel(/^密码/).fill(realPassword)
    await page.getByRole('button', { name: '登录工作空间' }).click()
    await expect(page).toHaveURL(/\/app$/)

    const createdName = `真实创建验收 ${Date.now()}`
    await page.goto('/app/ai/workspaces/new')
    await page
      .getByRole('combobox', { name: /当前项目/ })
      .selectOption({ label: 'AI Hub Builder 验收项目' })
    await page.getByLabel('工作空间名称').fill(createdName)
    await page
      .getByLabel('初始构建需求（仅预填）')
      .fill('创建后只预填，不自动发送')
    await page.getByRole('button', { name: '创建并进入 Studio' }).click()
    await expect(page.getByRole('heading', { name: createdName })).toBeVisible()
    await expect(page.getByLabel('构建需求')).toHaveValue(
      '创建后只预填，不自动发送',
    )

    await page.goto('/app/ai/workspaces')
    const projectSelect = page.getByRole('combobox', { name: /当前项目/ })
    await projectSelect.selectOption({ label: 'AI Hub Builder 验收项目' })
    await expect(page.getByText(/真实构建工作空间/).first()).toBeVisible()
    await page
      .getByText(/真实构建工作空间/)
      .first()
      .click()

    await expect(
      page.getByRole('heading', { name: /真实构建工作空间/ }),
    ).toBeVisible()
    await expect(page.getByText('真实 Agent 草稿').first()).toBeVisible()
    await page.getByRole('button', { name: 'Edit 编辑' }).click()
    await expect(page.getByLabel('Agent 指令（必填）')).toBeVisible()
    const savedInstruction = `真实保存：你是测试设计专家，请输出结构化测试用例。${Date.now()}`
    await page.getByLabel('Agent 指令（必填）').fill(savedInstruction)
    await page.getByRole('button', { name: '保存草稿' }).click()
    await expect(page.getByText('草稿已保存')).toBeVisible()

    await page.getByRole('button', { name: '切换到浅色主题' }).click()
    await page.getByRole('button', { name: '切换到深色主题' }).click()

    await page.getByLabel('构建需求').fill('创建一个真实测试设计 Agent')
    await page.getByRole('button', { name: '发送' }).click()
    await expect(page.getByText(/Builder Run ABR-/).first()).toBeVisible()
    await page.getByRole('button', { name: '停止' }).click()
    await expect(page.getByText(/终态：已取消/)).toBeVisible({
      timeout: 20_000,
    })

    await page.getByRole('button', { name: 'Debug 调试' }).click()
    await expect(page.getByText(/Builder Run ABR-/).first()).toBeVisible()
    await expect(page.getByText('已取消').first()).toBeVisible()

    await page.getByRole('button', { name: '重命名' }).click()
    await page.getByLabel('工作空间名称').fill('真实构建工作空间（已重命名）')
    await page.getByRole('button', { name: '保存名称' }).click()
    await expect(
      page.getByRole('heading', { name: /真实构建工作空间/ }),
    ).toBeVisible()

    await page.goto('/app/ai/workspaces')
    await expect(page.getByText('真实构建工作空间（已重命名）')).toBeVisible()
    await page.getByText(createdName).first().click()
    await page
      .getByRole('button', { name: '归档工作空间', exact: true })
      .click()
    await page.getByRole('button', { name: '确认归档', exact: true }).click()
    await expect(page).toHaveURL(/\/app\/ai\/workspaces$/)
    await expect(page.getByText(createdName)).toBeVisible()
    await expect(page.getByText('已归档').first()).toBeVisible()

    await page
      .getByRole('combobox', { name: /当前项目/ })
      .selectOption({ label: 'AI Hub Builder 空项目' })
    await expect(page.getByText('真实构建工作空间（已重命名）')).toHaveCount(0)
    await page
      .getByRole('combobox', { name: /当前项目/ })
      .selectOption({ label: 'AI Hub Builder 验收项目' })
    await expect(page.getByText('真实构建工作空间（已重命名）')).toBeVisible()
  })
})
