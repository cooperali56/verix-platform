import { expect, type Page } from '@playwright/test'

import { test } from './fixtures'

const grant = {
  access_token: 'home-fixture-token',
  expires_in: 300,
  user: {
    id: 'home-user',
    username: 'operator',
    is_admin: true,
    permissions: ['project:read', 'task:read', 'system:read', 'audit:read'],
  },
}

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

const health = {
  status: 'ready',
  dependencies: { postgres: true, redis: true, rabbitmq: true },
}

const projects = [
  {
    id: 'project-1',
    business_number: 'PRJ-0001',
    name: '质量工程平台',
    description: null,
    created_at: '2026-12-07T08:00:00Z',
  },
  {
    id: 'project-2',
    business_number: 'PRJ-0002',
    name: '客户门户',
    description: null,
    created_at: '2026-12-07T08:00:00Z',
  },
]

const tasks = [
  [
    'task-1',
    'TSK-0001',
    'maintenance.health',
    'running',
    40,
    '2026-12-08T01:20:00Z',
  ],
  [
    'task-2',
    'TSK-0002',
    'maintenance.audit_retention',
    'succeeded',
    100,
    '2026-12-07T07:30:00Z',
  ],
  [
    'task-3',
    'TSK-0003',
    'maintenance.sessions',
    'succeeded',
    100,
    '2026-12-06T09:10:00Z',
  ],
  [
    'task-4',
    'TSK-0004',
    'maintenance.health',
    'running',
    65,
    '2026-12-05T04:20:00Z',
  ],
  [
    'task-5',
    'TSK-0005',
    'maintenance.password_resets',
    'succeeded',
    100,
    '2026-12-04T03:15:00Z',
  ],
  [
    'task-6',
    'TSK-0006',
    'maintenance.health',
    'failed',
    100,
    '2026-12-03T06:40:00Z',
  ],
  [
    'task-7',
    'TSK-0007',
    'maintenance.audit_retention',
    'succeeded',
    100,
    '2026-12-02T02:30:00Z',
  ],
].map(([id, businessNumber, kind, status, progress, updatedAt]) => ({
  id: id as string,
  business_number: businessNumber as string,
  kind: kind as string,
  status: status as string,
  progress: progress as number,
  created_at: '2026-12-01T08:00:00Z',
  updated_at: updatedAt as string,
  actor_id: 'home-user',
  schedule_kind: null,
  error_code: null,
  result: null,
  attempt_count: 1,
  cancel_requested_at: null,
}))

async function mockHome(page: Page, empty = false) {
  await page.clock.setFixedTime(new Date('2026-12-08T02:00:00Z'))
  await page.route('**/api/v1/identity/refresh', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(grant),
    }),
  )
  await page.route('**/api/v1/identity/profile', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ username: 'operator', display_name: null }),
    }),
  )
  await page.route('**/api/v1/system/health', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(health),
    }),
  )
  await page.route('**/api/v1/audit/events*', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        items: empty ? [] : [auditEvent],
        total: empty ? 0 : 1,
        limit: 6,
        offset: 0,
      }),
    }),
  )
  await page.route('**/api/v1/projects', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(empty ? [] : projects),
    }),
  )
  await page.route('**/api/v1/tasks*', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        items: empty ? [] : tasks,
        total: empty ? 0 : tasks.length,
        limit: 100,
        offset: 0,
      }),
    }),
  )
}

async function setTheme(page: Page, theme: 'dark' | 'light') {
  await page.evaluate(
    (value) => window.localStorage.setItem('verix-theme', value),
    theme,
  )
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('data-theme', theme)
  await expect(
    page.getByRole('heading', { name: /欢迎回来，operator/ }),
  ).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
}

test.describe('home visual baselines', () => {
  test.skip(
    process.platform !== 'darwin',
    'macOS baselines are the Phase 03.1 visual reference; Linux baselines remain pending.',
  )

  test('1440 dark', async ({ page }) => {
    await mockHome(page)
    await page.goto('/app')
    await setTheme(page, 'dark')
    await expect(page).toHaveScreenshot('home-1440-dark.png', {
      fullPage: true,
    })
  })

  test('1440 light', async ({ page }) => {
    await mockHome(page)
    await page.goto('/app')
    await setTheme(page, 'light')
    await expect(page).toHaveScreenshot('home-1440-light.png', {
      fullPage: true,
    })
  })

  test('1920 dark', async ({ page }) => {
    await page.setViewportSize({ width: 1920, height: 1080 })
    await mockHome(page)
    await page.goto('/app')
    await setTheme(page, 'dark')
    await expect(page).toHaveScreenshot('home-1920-dark.png', {
      fullPage: true,
    })
  })

  test('1920 light', async ({ page }) => {
    await page.setViewportSize({ width: 1920, height: 1080 })
    await mockHome(page)
    await page.goto('/app')
    await setTheme(page, 'light')
    await expect(page).toHaveScreenshot('home-1920-light.png', {
      fullPage: true,
    })
  })

  test('tablet dark', async ({ page }) => {
    await page.setViewportSize({ width: 1024, height: 768 })
    await mockHome(page)
    await page.goto('/app')
    await setTheme(page, 'dark')
    await expect(page).toHaveScreenshot('home-tablet-dark.png', {
      fullPage: true,
    })
  })

  test('mobile dark', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await mockHome(page)
    await page.goto('/app')
    await setTheme(page, 'dark')
    await expect(page).toHaveScreenshot('home-mobile-dark.png', {
      fullPage: true,
    })
  })

  test('real empty state dark', async ({ page }) => {
    await mockHome(page, true)
    await page.goto('/app')
    await setTheme(page, 'dark')
    await expect(page.getByText('暂无动态')).toBeVisible()
    await expect(page).toHaveScreenshot('home-empty-dark.png', {
      fullPage: true,
    })
  })

  test('collapsed sidebar dark', async ({ page }) => {
    await mockHome(page)
    await page.goto('/app')
    await setTheme(page, 'dark')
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
      .toBe(68)
    await expect(page).toHaveScreenshot('home-collapsed-dark.png', {
      fullPage: true,
    })
  })

  test('account menu interaction dark', async ({ page }) => {
    await mockHome(page)
    await page.goto('/app')
    await setTheme(page, 'dark')
    await page.getByRole('button', { name: '账号菜单' }).click()
    await expect(page.getByRole('menuitem', { name: '退出登录' })).toBeVisible()
    await expect(page).toHaveScreenshot('home-menu-open-dark.png', {
      fullPage: true,
    })
  })
})
