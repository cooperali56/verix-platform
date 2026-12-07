import AxeBuilder from '@axe-core/playwright'
import { expect, type Page } from '@playwright/test'

import { test } from './fixtures'

const grant = {
  access_token: 'home-fixture-token',
  expires_in: 300,
  user: {
    id: 'home-user',
    username: 'operator',
    is_admin: false,
    permissions: ['project:read', 'task:read'],
  },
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

type HomeFixture = {
  permissions?: string[]
  projects?: typeof projects
  tasks?: typeof tasks
  projectsStatus?: number
  tasksStatus?: number
}

async function mockHome(page: Page, fixture: HomeFixture = {}) {
  const user = {
    ...grant.user,
    permissions: fixture.permissions ?? grant.user.permissions,
  }
  await page.route('**/api/v1/identity/refresh', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ ...grant, user }),
    }),
  )
  await page.route('**/api/v1/identity/logout', (route) =>
    route.fulfill({ status: 204, body: '' }),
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
}

test.describe('home workbench', () => {
  test('renders the app shell, real-shaped data and navigation state', async ({
    page,
  }) => {
    await mockHome(page)
    await page.goto('/app')

    await expect(
      page.getByRole('heading', { name: '质量工程工作台' }),
    ).toBeVisible()
    await expect(page.getByText(/你好，operator/)).toBeVisible()
    await expect(page.getByText('质量工程平台')).toBeVisible()
    await expect(page.getByText('健康检查')).toBeVisible()
    await expect(page.getByText('运行中')).toBeVisible()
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
    expect(metrics.sidebarWidth).toBe(248)
    expect(metrics.topbarHeight).toBe(60)
    expect(metrics.contentPadding).toBe('32px')
  })

  test('collapses the sidebar and persists the preference across reloads', async ({
    page,
  }) => {
    await mockHome(page)
    await page.goto('/app')
    await expect(
      page.getByRole('heading', { name: '质量工程工作台' }),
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
      page.getByRole('heading', { name: '质量工程工作台' }),
    ).toBeVisible()
    expect(
      await page.evaluate(
        () =>
          document
            .querySelector<HTMLElement>('[aria-label="主导航"]')
            ?.getBoundingClientRect().width ?? 0,
      ),
    ).toBe(64)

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

  test('shows empty states for empty project and task APIs', async ({
    page,
  }) => {
    await mockHome(page, { projects: [], tasks: [] })
    await page.goto('/app')

    await expect(page.getByText('暂无可见项目。')).toBeVisible()
    await expect(page.getByText('暂无待办')).toBeVisible()
  })

  test('shows permission states without requesting forbidden resources', async ({
    page,
  }) => {
    const dataRequests: string[] = []
    page.on('request', (request) => {
      const path = new URL(request.url()).pathname
      if (path === '/api/v1/projects' || path.startsWith('/api/v1/tasks')) {
        dataRequests.push(path)
      }
    })
    await mockHome(page, { permissions: [] })
    await page.goto('/app')

    await expect(page.getByText('无权限查看待办')).toBeVisible()
    await expect(page.getByText(/当前账号缺少 `project:read`/)).toBeVisible()
    expect(dataRequests).toEqual([])
  })

  test('shows recoverable API errors', async ({ page }) => {
    await mockHome(page, { projectsStatus: 500, tasksStatus: 500 })
    await page.goto('/app')

    await expect(page.getByText('不可用', { exact: true })).toBeVisible()
    await expect(page.getByText('待办加载失败')).toBeVisible()
  })

  test('supports tablet and mobile layouts with a drawer', async ({ page }) => {
    await mockHome(page)
    await page.setViewportSize({ width: 1024, height: 768 })
    await page.goto('/app')
    await expect(
      page.getByRole('heading', { name: '质量工程工作台' }),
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
      page.getByRole('heading', { name: '质量工程工作台' }),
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
      .toBe(0)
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
      page.getByRole('heading', { name: '质量工程工作台' }),
    ).toBeVisible()

    await page.getByRole('button', { name: '账号菜单' }).click()
    await expect(page.getByRole('menuitem', { name: '退出登录' })).toBeVisible()
    await page.getByRole('menuitem', { name: '退出登录' }).click()
    await expect(page).toHaveURL(/\/login$/)
    await expect(
      page.getByRole('heading', { name: '登录 VERIX' }),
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
      page.getByRole('heading', { name: '质量工程工作台' }),
    ).toBeVisible()
  })

  test('passes an automated accessibility scan in both themes', async ({
    page,
  }) => {
    await mockHome(page)
    await page.goto('/app')
    await expect(
      page.getByRole('heading', { name: '质量工程工作台' }),
    ).toBeVisible()

    for (const theme of ['dark', 'light'] as const) {
      await page.evaluate(
        (value) => window.localStorage.setItem('verix-theme', value),
        theme,
      )
      await page.reload()
      await expect(page.locator('html')).toHaveAttribute('data-theme', theme)
      await expect(page.getByText('质量工程平台')).toBeVisible()
      await expect(page.getByText('健康检查')).toBeVisible()
      await expect(
        page.getByRole('button', { name: '刷新工作台' }).first(),
      ).toBeEnabled()
      await expect
        .poll(async () =>
          page
            .getByRole('button', { name: '刷新工作台' })
            .evaluateAll((buttons) =>
              buttons.every(
                (button) => getComputedStyle(button).opacity === '1',
              ),
            ),
        )
        .toBe(true)
      const results = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa'])
        .analyze()
      expect(results.violations).toEqual([])
    }
  })
})
