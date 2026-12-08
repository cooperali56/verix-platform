import AxeBuilder from '@axe-core/playwright'
import { expect, type Page } from '@playwright/test'

import { test } from './fixtures'

const baseUser = {
  id: 'home-user',
  username: 'operator',
  is_admin: false,
  permissions: ['project:read', 'task:read'] as string[],
}

const projects = [
  {
    id: 'project-1',
    business_number: 'PRJ-0001',
    name: '质量工程平台',
    description: null,
    created_at: '2026-12-07T08:00:00Z',
  },
]

const tasks = [
  {
    id: 'task-1',
    business_number: 'TSK-0001',
    kind: 'maintenance.health',
    status: 'running',
    progress: 40,
    created_at: '2026-12-07T08:00:00Z',
    updated_at: '2026-12-07T08:05:00Z',
    actor_id: 'home-user',
    schedule_kind: null,
    error_code: null,
    result: null,
    attempt_count: 1,
    cancel_requested_at: null,
  },
]

const auditEvent = {
  id: 'audit-1',
  actor_id: 'home-user',
  action: 'auth.login',
  module: 'auth',
  category: 'login',
  resource: 'user',
  resource_id: 'home-user',
  occurred_at: '2026-12-08T02:32:00Z',
  outcome: 'success',
  request_id: '019a0000-0000-7000-8000-000000000031',
  source_ip: null,
  status_code: 200,
  before: {},
  after: {},
}

const healthReady = {
  status: 'ready',
  dependencies: { postgres: true, redis: true, rabbitmq: true },
}

type HomeFixture = {
  permissions?: string[]
  isAdmin?: boolean
  projects?: typeof projects
  tasks?: typeof tasks
  audit?: (typeof auditEvent)[]
  health?: typeof healthReady
  projectsStatus?: number
  tasksStatus?: number
  healthStatus?: number
  auditStatus?: number
}

async function mockHome(page: Page, fixture: HomeFixture = {}) {
  await page.clock.setFixedTime(new Date('2026-12-08T02:00:00Z'))
  const user = {
    ...baseUser,
    is_admin: fixture.isAdmin ?? false,
    permissions: fixture.permissions ?? baseUser.permissions,
  }
  await page.route('**/api/v1/identity/refresh', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        access_token: 'home-fixture-token',
        expires_in: 300,
        user,
      }),
    }),
  )
  await page.route('**/api/v1/identity/logout', (route) =>
    route.fulfill({ status: 204, body: '' }),
  )
  await page.route('**/api/v1/identity/profile', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ username: 'operator', display_name: null }),
    }),
  )
  await page.route('**/api/v1/identity/profile/sessions', (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: '[]' }),
  )
  await page.route('**/api/v1/identity/profile/logins', (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: '[]' }),
  )
  await page.route('**/api/v1/projects', (route) =>
    route.fulfill({
      status: fixture.projectsStatus ?? 200,
      contentType: 'application/json',
      body: JSON.stringify(
        fixture.projectsStatus
          ? { code: 'server_error' }
          : (fixture.projects ?? projects),
      ),
    }),
  )
  await page.route('**/api/v1/tasks*', (route) =>
    route.fulfill({
      status: fixture.tasksStatus ?? 200,
      contentType: 'application/json',
      body: JSON.stringify(
        fixture.tasksStatus
          ? { code: 'server_error' }
          : {
              items: fixture.tasks ?? tasks,
              total: (fixture.tasks ?? tasks).length,
              limit: 100,
              offset: 0,
            },
      ),
    }),
  )
  await page.route('**/api/v1/system/health', (route) =>
    route.fulfill({
      status: fixture.healthStatus ?? 200,
      contentType: 'application/json',
      body: JSON.stringify(
        fixture.healthStatus
          ? { code: 'server_error' }
          : (fixture.health ?? healthReady),
      ),
    }),
  )
  await page.route('**/api/v1/audit/events*', (route) =>
    route.fulfill({
      status: fixture.auditStatus ?? 200,
      contentType: 'application/json',
      body: JSON.stringify(
        fixture.auditStatus
          ? { code: 'server_error' }
          : {
              items: fixture.audit ?? [auditEvent],
              total: (fixture.audit ?? [auditEvent]).length,
              limit: 6,
              offset: 0,
            },
      ),
    }),
  )
}

test.describe('home workbench', () => {
  test('renders the app shell, real overview and authorized entry points', async ({
    page,
  }) => {
    await mockHome(page)
    await page.goto('/app')

    await expect(
      page.getByRole('heading', { name: /欢迎回来，operator/ }),
    ).toBeVisible()
    await expect(page.getByText('处理中任务')).toBeVisible()
    await expect(page.getByText('可见项目')).toBeVisible()
    await expect(page.getByText('健康检查').first()).toBeVisible()
    await expect(page.getByText('运行中').first()).toBeVisible()
    await expect(
      page.getByRole('link', { name: /个人设置/ }).first(),
    ).toBeVisible()
    await expect(page.getByRole('link', { name: '首页' })).toHaveAttribute(
      'aria-current',
      'page',
    )
    await expect(
      page.getByRole('navigation', { name: '面包屑' }),
    ).toContainText('首页')

    const metrics = await page.evaluate(() => {
      const sidebar =
        document.querySelector<HTMLElement>('[aria-label="主导航"]')
      const topbar = document.querySelector<HTMLElement>('header')
      const content = document.querySelector<HTMLElement>('#main')
      return {
        sidebarWidth: sidebar?.getBoundingClientRect().width,
        topbarHeight: topbar?.getBoundingClientRect().height,
        contentPadding: content ? getComputedStyle(content).padding : null,
      }
    })
    expect(metrics.sidebarWidth).toBe(216)
    expect(metrics.topbarHeight).toBe(60)
    expect(metrics.contentPadding).toBe('32px')
  })

  test('collapses the sidebar and persists the preference across reloads', async ({
    page,
  }) => {
    await mockHome(page)
    await page.goto('/app')
    await expect(
      page.getByRole('heading', { name: /欢迎回来，operator/ }),
    ).toBeVisible()

    await page.getByRole('button', { name: '折叠侧边栏' }).click()
    await expect
      .poll(async () =>
        page.evaluate(
          () =>
            document
              .querySelector<HTMLElement>('[aria-label="主导航"]')
              ?.getBoundingClientRect().width ?? 0,
        ),
      )
      .toBeLessThan(100)

    await page.reload()
    await expect(
      page.getByRole('heading', { name: /欢迎回来，operator/ }),
    ).toBeVisible()
    expect(
      await page.evaluate(
        () =>
          document
            .querySelector<HTMLElement>('[aria-label="主导航"]')
            ?.getBoundingClientRect().width ?? 0,
      ),
    ).toBe(68)

    await page.getByRole('button', { name: '展开侧边栏' }).click()
    await expect
      .poll(async () =>
        page.evaluate(
          () =>
            document
              .querySelector<HTMLElement>('[aria-label="主导航"]')
              ?.getBoundingClientRect().width ?? 0,
        ),
      )
      .toBeGreaterThan(200)
  })

  test('deduplicates the shared profile read on first load', async ({
    page,
  }) => {
    let profileRequests = 0
    page.on('request', (request) => {
      if (new URL(request.url()).pathname === '/api/v1/identity/profile') {
        profileRequests += 1
      }
    })
    await mockHome(page)
    await page.goto('/app')
    await expect(
      page.getByRole('heading', { name: /欢迎回来，operator/ }),
    ).toBeVisible()
    await page.waitForTimeout(300)
    expect(profileRequests).toBe(1)
  })

  test('shows honest empty states for empty project, task and audit APIs', async ({
    page,
  }) => {
    await mockHome(page, { projects: [], tasks: [], audit: [] })
    await page.goto('/app')

    await expect(page.getByText('暂无动态')).toBeVisible()
    await expect(page.getByText('0').first()).toBeVisible()
    await expect(page.getByText('暂无可见项目。')).toBeHidden()
  })

  test('shows permission states without requesting forbidden resources', async ({
    page,
  }) => {
    const dataRequests: string[] = []
    page.on('request', (request) => {
      const path = new URL(request.url()).pathname
      if (
        path === '/api/v1/projects' ||
        path.startsWith('/api/v1/tasks') ||
        path === '/api/v1/system/health' ||
        path.startsWith('/api/v1/audit/events')
      ) {
        dataRequests.push(path)
      }
    })
    await mockHome(page, { permissions: [] })
    await page.goto('/app')

    await expect(page.getByText('无动态读取权限')).toBeVisible()
    await expect(
      page.getByText('可访问入口', { exact: true }).first(),
    ).toBeVisible()
    await expect(page.getByText('处理中任务')).toBeHidden()
    expect(dataRequests).toEqual([])
  })

  test('isolates recoverable API errors', async ({ page }) => {
    await mockHome(page, { projectsStatus: 500, tasksStatus: 500 })
    await page.goto('/app')

    await expect(page.getByText('最近动态暂不可用')).toBeVisible()
    await expect(
      page.getByRole('button', { name: '重试' }).first(),
    ).toBeVisible()
    await expect(
      page.getByRole('heading', { name: /欢迎回来，operator/ }),
    ).toBeVisible()
  })

  test('shows real health summary and audit activity for administrators', async ({
    page,
  }) => {
    const auditRequests: string[] = []
    page.on('request', (request) => {
      const url = new URL(request.url())
      if (url.pathname === '/api/v1/audit/events') {
        auditRequests.push(url.search)
      }
    })
    await mockHome(page, {
      permissions: ['project:read', 'task:read', 'system:read', 'audit:read'],
    })
    await page.goto('/app')

    await expect(
      page.getByRole('img', { name: '3 / 3 项依赖正常' }),
    ).toBeVisible()
    await expect(page.getByText('PostgreSQL')).toBeVisible()
    await expect(page.getByText('账号登录')).toBeVisible()
    await expect(page.getByRole('link', { name: /全部审计记录/ })).toBeVisible()

    await page.getByRole('combobox', { name: '动态类型' }).selectOption('login')
    await expect
      .poll(() =>
        auditRequests.some((query) => query.includes('category=login')),
      )
      .toBe(true)
  })

  test('renders a real task trend with keyboard points and a data table', async ({
    page,
  }) => {
    const baseTask = tasks[0] as (typeof tasks)[number]
    const chartTasks = (
      [
        ['trend-1', '2026-12-08T01:00:00Z', 'running'],
        ['trend-2', '2026-12-07T02:00:00Z', 'succeeded'],
        ['trend-3', '2026-12-06T03:00:00Z', 'succeeded'],
        ['trend-4', '2026-12-05T04:00:00Z', 'failed'],
        ['trend-5', '2026-12-04T05:00:00Z', 'succeeded'],
        ['trend-6', '2026-12-03T06:00:00Z', 'running'],
        ['trend-7', '2026-12-02T07:00:00Z', 'succeeded'],
      ] as const
    ).map(([id, updatedAt, status]) => ({
      ...baseTask,
      id,
      business_number: `TSK-${id}`,
      status,
      updated_at: updatedAt,
    }))
    await mockHome(page, {
      permissions: ['project:read', 'task:read', 'system:read', 'audit:read'],
      tasks: chartTasks,
    })
    await page.goto('/app')

    await expect(page.getByText('任务活动趋势')).toBeVisible()
    await expect(page.getByText('任务更新 · 个')).toBeVisible()
    const sevenDays = page.getByRole('button', { name: '7 天' })
    const fourteenDays = page.getByRole('button', { name: '14 天' })
    await expect(sevenDays).toHaveAttribute('aria-pressed', 'true')

    await page.locator('svg rect[tabindex="0"]').first().focus()
    await expect(page.getByText(/更新 \d+ · 已完成 \d+/)).toBeVisible()

    await page.getByText('查看数据表').click()
    await expect(
      page.getByRole('table', { name: /近 7 天任务更新/ }),
    ).toBeVisible()
    await expect(page.getByRole('row')).toHaveCount(8)

    await fourteenDays.click()
    await expect(fourteenDays).toHaveAttribute('aria-pressed', 'true')
    await expect(
      page.getByRole('table', { name: /近 14 天任务更新/ }),
    ).toBeVisible()
    await expect(page.getByRole('row')).toHaveCount(15)
  })

  test('shows partial health without counting a failing dependency as normal', async ({
    page,
  }) => {
    await mockHome(page, {
      permissions: ['project:read', 'task:read', 'system:read'],
      health: {
        status: 'unavailable',
        dependencies: { postgres: true, redis: false, rabbitmq: true },
      },
    })
    await page.goto('/app')

    await expect(
      page.getByRole('img', { name: '2 / 3 项依赖正常' }),
    ).toBeVisible()
    await expect(page.getByText('需关注')).toBeVisible()
    await expect(page.getByLabel('Redis 异常')).toBeVisible()
  })

  test('keeps health visible when audit activity fails', async ({ page }) => {
    await mockHome(page, {
      permissions: ['project:read', 'task:read', 'system:read', 'audit:read'],
      auditStatus: 500,
    })
    await page.goto('/app')

    await expect(
      page.getByRole('img', { name: '3 / 3 项依赖正常' }),
    ).toBeVisible()
    await expect(page.getByText('最近动态暂不可用')).toBeVisible()
  })

  test('does not animate panels when reduced motion is requested', async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await mockHome(page)
    await page.goto('/app')
    await expect(
      page.getByRole('heading', { name: /欢迎回来，operator/ }),
    ).toBeVisible()

    const animationName = await page
      .locator('[class*="overviewPanel"]')
      .evaluate((node) => getComputedStyle(node).animationName)
    expect(animationName).toBe('none')
  })

  test('opens the command palette with the keyboard and navigates to a real route', async ({
    page,
  }) => {
    await mockHome(page)
    await page.goto('/app')
    await expect(
      page.getByRole('heading', { name: /欢迎回来，operator/ }),
    ).toBeVisible()

    await page.keyboard.press('Control+K')
    const input = page.getByRole('combobox', { name: '搜索可访问的功能' })
    await expect(input).toBeFocused()
    await input.fill('个人')
    await expect(page.getByRole('option', { name: /个人设置/ })).toBeVisible()
    await input.press('Enter')

    await expect(page).toHaveURL(/\/app\/account$/)
    await expect(page.getByRole('heading', { name: '个人设置' })).toBeVisible()
  })

  test('supports tablet and mobile layouts with a drawer', async ({ page }) => {
    await mockHome(page)
    await page.setViewportSize({ width: 1024, height: 768 })
    await page.goto('/app')
    await expect(
      page.getByRole('heading', { name: /欢迎回来，operator/ }),
    ).toBeVisible()
    expect(
      await page.evaluate(
        () =>
          document.documentElement.scrollWidth -
          document.documentElement.clientWidth,
      ),
    ).toBeLessThanOrEqual(1)

    await page.setViewportSize({ width: 390, height: 844 })
    await page.reload()
    await expect(
      page.getByRole('heading', { name: /欢迎回来，operator/ }),
    ).toBeVisible()
    expect(
      await page.evaluate(
        () =>
          document.documentElement.scrollWidth -
          document.documentElement.clientWidth,
      ),
    ).toBeLessThanOrEqual(1)

    await page.getByRole('button', { name: '打开导航' }).click()
    await expect
      .poll(async () =>
        page.evaluate(
          () =>
            document
              .querySelector<HTMLElement>('[aria-label="主导航"]')
              ?.getBoundingClientRect().left ?? -999,
        ),
      )
      .toBeLessThan(20)
    await page
      .getByRole('button', { name: '关闭导航遮罩' })
      .click({ position: { x: 350, y: 400 } })
    await expect
      .poll(async () =>
        page.evaluate(
          () =>
            document
              .querySelector<HTMLElement>('[aria-label="主导航"]')
              ?.getBoundingClientRect().left ?? 0,
        ),
      )
      .toBeLessThan(0)
  })

  test('opens the account menu and logs out through the real session action', async ({
    page,
  }) => {
    await mockHome(page)
    await page.goto('/app')
    await expect(
      page.getByRole('heading', { name: /欢迎回来，operator/ }),
    ).toBeVisible()

    await page.getByRole('button', { name: '账号菜单' }).click()
    await expect(page.getByRole('menuitem', { name: '退出登录' })).toBeVisible()
    await page.getByRole('menuitem', { name: '退出登录' }).click()
    await expect(page).toHaveURL(/\/login$/)
    await expect(
      page.getByRole('heading', { name: '欢迎回来。' }),
    ).toBeVisible()
  })

  test('persists the selected theme across reloads', async ({ page }) => {
    await mockHome(page)
    await page.goto('/app')
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')

    await page.getByRole('button', { name: '切换到浅色主题' }).click()
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
    await page.reload()
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
    await expect(
      page.getByRole('heading', { name: /欢迎回来，operator/ }),
    ).toBeVisible()
  })

  test('passes an automated accessibility scan in both themes', async ({
    page,
  }) => {
    await mockHome(page, {
      permissions: ['project:read', 'task:read', 'system:read', 'audit:read'],
    })
    await page.goto('/app')
    await expect(
      page.getByRole('heading', { name: /欢迎回来，operator/ }),
    ).toBeVisible()

    for (const theme of ['dark', 'light'] as const) {
      await page.evaluate(
        (value) => window.localStorage.setItem('verix-theme', value),
        theme,
      )
      await page.reload()
      await expect(page.locator('html')).toHaveAttribute('data-theme', theme)
      await expect(page.getByText('账号登录')).toBeVisible()
      await expect(page.getByText('PostgreSQL')).toBeVisible()
      const results = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa'])
        .analyze()
      expect(results.violations).toEqual([])
    }
  })
})
