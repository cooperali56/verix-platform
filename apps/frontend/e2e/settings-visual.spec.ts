import { expect, type Page } from '@playwright/test'

import { test } from './fixtures'

const grant = {
  access_token: 'settings-visual',
  expires_in: 300,
  user: {
    id: 'admin-user',
    username: 'operator',
    is_admin: true,
    permissions: [
      'system:read',
      'config:read',
      'config:update',
      'audit:read',
      'audit:export',
      'task:read',
      'task:cancel',
      'task:retry',
      'task:schedule',
    ],
  },
}
const now = '2026-12-07T10:00:00Z'
const config = {
  version: 2,
  values: {
    platform_name: 'VERIX',
    login_attempts: 5,
    default_theme: 'system',
    default_locale: 'zh-CN',
    default_density: 'auto',
  },
  definitions: {
    platform_name: {
      group: 'platform',
      default: 'VERIX',
      kind: 'text',
      choices: [],
      max_length: 48,
    },
    login_attempts: {
      group: 'security',
      default: 5,
      kind: 'integer',
      choices: [],
      min_value: 1,
      max_value: 5,
    },
    default_theme: {
      group: 'defaults',
      default: 'system',
      kind: 'choice',
      choices: ['light', 'dark', 'system'],
    },
    default_locale: {
      group: 'defaults',
      default: 'zh-CN',
      kind: 'choice',
      choices: ['zh-CN', 'en-US'],
    },
    default_density: {
      group: 'defaults',
      default: 'auto',
      kind: 'choice',
      choices: ['auto', 'compact', 'standard', 'comfortable'],
    },
  },
}
const event = {
  id: 'event-1',
  actor_id: 'admin-user',
  action: 'config.update',
  module: 'system',
  category: 'operation',
  resource: 'configuration',
  resource_id: '2',
  occurred_at: now,
  outcome: 'success',
  request_id: 'request-1',
  source_ip: '127.0.0.1',
  status_code: 200,
  before: { platform_name: 'VERIX' },
  after: { platform_name: 'VERIX QA' },
}
const task = {
  id: 'task-1',
  business_number: 'TASK-000001',
  kind: 'maintenance.sessions',
  status: 'succeeded',
  progress: 100,
  created_at: now,
  updated_at: now,
  actor_id: null,
  schedule_kind: 'maintenance.sessions',
  error_code: null,
  result: { removed: 4 },
  attempt_count: 1,
  cancel_requested_at: null,
}

async function mock(page: Page) {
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
      body: JSON.stringify({ username: 'operator', display_name: 'Operator' }),
    }),
  )
  await page.route('**/api/v1/identity/profile/sessions', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify([
        {
          id: 's1',
          created_at: now,
          expires_at: '2026-12-07T11:00:00Z',
          current: true,
        },
      ]),
    }),
  )
  await page.route('**/api/v1/identity/profile/logins', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify([{ occurred_at: now, success: true }]),
    }),
  )
  await page.route('**/api/v1/system/configuration', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(config),
    }),
  )
  await page.route('**/api/v1/system/version', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ platform_version: '0.1.0', api_version: '0.1.0' }),
    }),
  )
  await page.route('**/api/v1/system/defaults', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        version: 2,
        platform_name: 'VERIX',
        default_theme: 'system',
        default_locale: 'zh-CN',
        default_density: 'auto',
      }),
    }),
  )
  await page.route('**/api/v1/system/health', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        status: 'ready',
        dependencies: { postgres: true, redis: true, rabbitmq: true },
      }),
    }),
  )
  await page.route('**/api/v1/audit/catalog', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify([
        { action: 'config.update', module: 'system', category: 'operation' },
      ]),
    }),
  )
  await page.route('**/api/v1/audit/events**', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ items: [event], total: 1, limit: 20, offset: 0 }),
    }),
  )
  await page.route('**/api/v1/tasks**', async (route) => {
    const path = new URL(route.request().url()).pathname
    if (path.endsWith('/catalog'))
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify([
          { kind: 'maintenance.sessions', queue: 'maintenance' },
        ]),
      })
    if (path.endsWith('/schedules'))
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify([
          {
            kind: 'maintenance.sessions',
            enabled: true,
            interval_seconds: 3600,
            version: 1,
            next_run_at: now,
          },
        ]),
      })
    if (path.endsWith('/status'))
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          worker: true,
          beat: true,
          broker: true,
          redis: true,
          queues: [{ name: 'maintenance', pending: 0 }],
        }),
      })
    return route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ items: [task], total: 1, limit: 20, offset: 0 }),
    })
  })
}

async function ready(
  page: Page,
  path: string,
  heading: string,
  theme: 'dark' | 'light',
) {
  await page.goto(path)
  await page.evaluate(
    (value) => window.localStorage.setItem('verix-theme', value),
    theme,
  )
  await page.reload()
  await expect(page.getByRole('heading', { name: heading })).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
}

test.describe('settings visual baselines', () => {
  test.skip(
    process.platform !== 'darwin',
    'macOS baselines are the current reference.',
  )

  for (const theme of ['dark', 'light'] as const) {
    test(`personal profile 1440 ${theme}`, async ({ page }) => {
      await mock(page)
      await ready(page, '/app/account', '个人设置', theme)
      await expect(
        page.getByRole('navigation', { name: '个人设置分类' }),
      ).toBeVisible()
      await expect(page).toHaveScreenshot(
        `settings-personal-1440-${theme}.png`,
        { fullPage: true },
      )
    })
    test(`system general 1440 ${theme}`, async ({ page }) => {
      await mock(page)
      await ready(page, '/app/platform/general', '系统设置', theme)
      await expect(
        page.getByRole('heading', { name: '平台默认值' }),
      ).toBeVisible()
      await expect(page).toHaveScreenshot(`settings-system-1440-${theme}.png`, {
        fullPage: true,
      })
    })
  }

  test('personal security dark', async ({ page }) => {
    await mock(page)
    await ready(page, '/app/account?section=security', '个人设置', 'dark')
    await expect(page.getByRole('heading', { name: '修改密码' })).toBeVisible()
    await expect(page).toHaveScreenshot('settings-security-dark.png', {
      fullPage: true,
    })
  })

  test('personal preferences dark', async ({ page }) => {
    await mock(page)
    await ready(page, '/app/account?section=preferences', '个人设置', 'dark')
    await expect(page.getByRole('heading', { name: '主题' })).toBeVisible()
    await expect(page).toHaveScreenshot('settings-preferences-dark.png', {
      fullPage: true,
    })
  })

  test('personal sessions dark', async ({ page }) => {
    await mock(page)
    await ready(page, '/app/account?section=sessions', '个人设置', 'dark')
    await expect(page.getByRole('heading', { name: '登录会话' })).toBeVisible()
    await expect(page).toHaveScreenshot('settings-sessions-dark.png', {
      fullPage: true,
    })
  })

  test('personal access dark', async ({ page }) => {
    await mock(page)
    await ready(page, '/app/account?section=access', '个人设置', 'dark')
    await expect(page.getByRole('heading', { name: '我的角色' })).toBeVisible()
    await expect(page).toHaveScreenshot('settings-access-dark.png', {
      fullPage: true,
    })
  })

  test('audit dark', async ({ page }) => {
    await mock(page)
    await ready(page, '/app/platform/audit', '系统设置', 'dark')
    await expect(page.getByText('config.update')).toBeVisible()
    await expect(page).toHaveScreenshot('settings-audit-dark.png', {
      fullPage: true,
    })
  })

  test('tasks dark', async ({ page }) => {
    await mock(page)
    await ready(page, '/app/platform/tasks', '系统设置', 'dark')
    await expect(page.getByText('会话清理')).toBeVisible()
    await expect(page).toHaveScreenshot('settings-tasks-dark.png', {
      fullPage: true,
    })
  })

  test('schedule dark', async ({ page }) => {
    await mock(page)
    await ready(page, '/app/platform/schedule', '系统设置', 'dark')
    await expect(page.getByText('1 小时')).toBeVisible()
    await expect(page).toHaveScreenshot('settings-schedule-dark.png', {
      fullPage: true,
    })
  })

  test('health dark', async ({ page }) => {
    await mock(page)
    await ready(page, '/app/platform/health', '系统设置', 'dark')
    await expect(page.getByRole('heading', { name: '服务健康' })).toBeVisible()
    await expect(page).toHaveScreenshot('settings-health-dark.png', {
      fullPage: true,
    })
  })

  test('about dark', async ({ page }) => {
    await mock(page)
    await ready(page, '/app/platform/about', '系统设置', 'dark')
    await expect(
      page.getByRole('heading', { name: '版本与构建' }),
    ).toBeVisible()
    await expect(page).toHaveScreenshot('settings-about-dark.png', {
      fullPage: true,
    })
  })
})
