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
  {
    id: 'project-2',
    business_number: 'PRJ-0002',
    name: '客户门户',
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
  {
    id: 'task-2',
    business_number: 'TSK-0002',
    kind: 'maintenance.audit_retention',
    status: 'succeeded',
    progress: 100,
    created_at: '2026-12-07T07:00:00Z',
    updated_at: '2026-12-07T07:30:00Z',
    actor_id: 'home-user',
    schedule_kind: null,
    error_code: null,
    result: null,
    attempt_count: 1,
    cancel_requested_at: null,
  },
]

async function mockHome(page: Page, empty = false) {
  await page.route('**/api/v1/identity/refresh', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(grant),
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
  await expect(page.getByRole('heading', { name: /你好，/ })).toBeVisible()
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
    await expect(page.getByText('暂无处理中的工作')).toBeVisible()
    await expect(page.getByText('暂无工作记录')).toBeVisible()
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
      .toBe(64)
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
