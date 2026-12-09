import AxeBuilder from '@axe-core/playwright'
import { expect, type Page } from '@playwright/test'

import { test } from './fixtures'

const permissions = [
  'system:read',
  'config:read',
  'config:update',
  'audit:read',
  'audit:export',
  'task:read',
  'task:cancel',
  'task:retry',
  'task:schedule',
]

const grant = {
  access_token: 'settings-token',
  expires_in: 300,
  user: { id: 'admin-user', username: 'operator', is_admin: true, permissions },
}

const profile = { username: 'operator', display_name: 'Operator' }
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

async function mockSettings(page: Page) {
  await page.route('**/api/v1/identity/refresh', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(grant),
    }),
  )
  await page.route('**/api/v1/identity/profile/sessions', async (route) => {
    if (route.request().method() === 'DELETE') {
      await route.fulfill({ status: 204, body: '' })
      return
    }
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify([
        {
          id: 'session-current',
          created_at: now,
          expires_at: '2026-12-07T11:00:00Z',
          current: true,
        },
        {
          id: 'session-other',
          created_at: now,
          expires_at: '2026-12-07T11:00:00Z',
          current: false,
        },
      ]),
    })
  })
  await page.route('**/api/v1/identity/profile/logins', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify([{ occurred_at: now, success: true }]),
    }),
  )
  await page.route('**/api/v1/identity/profile/password', (route) =>
    route.fulfill({ status: 204, body: '' }),
  )
  await page.route('**/api/v1/identity/profile', async (route) => {
    if (route.request().method() === 'PUT') {
      const body = route.request().postDataJSON()
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          username: 'operator',
          display_name: body.display_name,
        }),
      })
      return
    }
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(profile),
    })
  })
  await page.route('**/api/v1/system/configuration', async (route) => {
    if (route.request().method() === 'PUT') {
      const body = route.request().postDataJSON()
      const next = structuredClone(config)
      next.version += 1
      Object.assign(next.values, body.changes)
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(next),
      })
      return
    }
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(config),
    })
  })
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
  await page.route('**/api/v1/audit/events**', (route) => {
    if (new URL(route.request().url()).pathname.endsWith('/events/event-1')) {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(event),
      })
    }
    return route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ items: [event], total: 1, limit: 20, offset: 0 }),
    })
  })
  await page.route('**/api/v1/audit/export**', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/x-ndjson',
      body: `${JSON.stringify(event)}\n`,
    }),
  )
  await page.route('**/api/v1/tasks**', async (route) => {
    const path = new URL(route.request().url()).pathname
    if (path.endsWith('/catalog')) {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify([
          { kind: 'maintenance.sessions', queue: 'maintenance' },
        ]),
      })
    }
    if (path.endsWith('/schedules')) {
      if (route.request().method() === 'PUT') {
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            kind: 'maintenance.sessions',
            enabled: true,
            interval_seconds: 3600,
            version: 2,
            next_run_at: now,
          }),
        })
      }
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
    }
    if (path.endsWith('/status')) {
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
    }
    if (path.endsWith('/task-1')) {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          ...task,
          attempts: [
            {
              number: 1,
              status: 'succeeded',
              started_at: now,
              finished_at: now,
              error_code: null,
            },
          ],
        }),
      })
    }
    return route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ items: [task], total: 1, limit: 20, offset: 0 }),
    })
  })
}

test.describe('platform settings', () => {
  test('opens personal settings from the account menu and saves profile/password/session', async ({
    page,
  }) => {
    await mockSettings(page)
    await page.goto('/app')
    await page.getByRole('button', { name: '账号菜单' }).click()
    await page.getByRole('menuitem', { name: '个人设置' }).click()
    await expect(page.getByRole('heading', { name: '个人设置' })).toBeVisible()
    await expect(page.getByRole('button', { name: '保存修改' })).toBeDisabled()
    await expect(
      page
        .getByRole('navigation', { name: '工作区导航' })
        .getByText('个人设置'),
    ).toHaveCount(0)
    await page.getByLabel(/^显示名称/).fill('Operator Updated')
    await page.getByRole('button', { name: '保存修改' }).click()
    await expect(page.getByText('个人资料已保存')).toBeVisible()
    await page.getByRole('button', { name: '账户安全', exact: true }).click()
    await page.getByLabel(/^当前密码/).fill('current-password')
    await page.getByLabel(/^新密码/).fill('new-password-12345')
    await page.getByLabel(/^确认新密码/).fill('new-password-12345')
    await page.getByRole('button', { name: '更新密码' }).click()
    await expect(
      page.getByRole('alertdialog', { name: '确认修改密码？' }),
    ).toBeVisible()
    await page.getByRole('button', { name: '确认修改' }).click()
    await expect(page.getByText('密码已更新')).toBeVisible()
    await page.getByRole('button', { name: '登录会话', exact: true }).click()
    await page.getByRole('button', { name: '退出其他会话' }).click()
    await expect(
      page.getByRole('alertdialog', { name: '撤销登录会话' }),
    ).toBeVisible()
    await page.getByRole('button', { name: '撤销', exact: true }).click()
    await expect(page.getByText('会话已撤销')).toBeVisible()
    await page.getByRole('button', { name: '界面偏好', exact: true }).click()
    await page.getByRole('button', { name: /^浅色/ }).click()
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
    await page.getByRole('button', { name: '保存修改' }).click()
    await expect(page.getByText('界面偏好已保存')).toBeVisible()
    await page.getByRole('button', { name: '我的权限', exact: true }).click()
    await page.locator('summary').filter({ hasText: '系统设置' }).click()
    await expect(page.getByText('system:read', { exact: true })).toBeVisible()
  })

  test('validates password length and confirmation before submitting', async ({
    page,
  }) => {
    await mockSettings(page)
    await page.goto('/app/account?section=security')
    await page.getByLabel(/^新密码/).fill('short')
    await page.getByLabel(/^确认新密码/).fill('short')
    await page.getByRole('button', { name: '更新密码' }).click()
    await expect(page.getByText('请输入当前密码。')).toBeVisible()
    await page.getByLabel(/^当前密码/).fill('current-password')
    await page.getByRole('button', { name: '更新密码' }).click()
    await expect(page.getByText('新密码至少 15 个字符。')).toBeVisible()
    await page.getByLabel(/^新密码/).fill('new-password-12345')
    await page.getByLabel(/^确认新密码/).fill('different-password')
    await page.getByRole('button', { name: '更新密码' }).click()
    await expect(page.getByText('两次输入的新密码不一致。')).toBeVisible()
    await expect(
      page.getByRole('alertdialog', { name: '确认修改密码？' }),
    ).toHaveCount(0)
  })

  test('guards unsaved personal edits when switching categories', async ({
    page,
  }) => {
    await mockSettings(page)
    await page.goto('/app/account')
    const display = page.getByLabel(/^显示名称/)
    await display.fill('Changed Operator')
    await page.getByRole('button', { name: '账户安全', exact: true }).click()
    await expect(
      page.getByRole('alertdialog', { name: '放弃未保存的修改？' }),
    ).toBeVisible()
    await page.getByRole('button', { name: '继续编辑' }).click()
    await expect(display).toHaveValue('Changed Operator')
    await page.getByRole('button', { name: '账户安全', exact: true }).click()
    await page.getByRole('button', { name: '放弃修改' }).click()
    await expect(page.getByRole('heading', { name: '修改密码' })).toBeVisible()
  })

  test('previews and persists the system theme preference', async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme: 'light' })
    await mockSettings(page)
    await page.goto('/app/account?section=preferences')
    await expect(page.getByRole('heading', { name: '主题' })).toBeVisible()
    await page.getByRole('button', { name: '跟随系统' }).click()
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
    await page.getByRole('button', { name: '保存修改' }).click()
    await expect(page.getByText('界面偏好已保存')).toBeVisible()
    await page.reload()
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
    await page.getByRole('button', { name: /^深色/ }).click()
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  })

  test('defaults the system console to the allowed health view', async ({
    page,
  }) => {
    await mockSettings(page)
    await page.goto('/app/platform')
    await expect(page).toHaveURL(/\/app\/platform\/health$/)
    await expect(page.getByRole('heading', { name: '系统设置' })).toBeVisible()
    await expect(
      page
        .getByRole('navigation', { name: '系统设置分类' })
        .getByRole('link', { name: '运行状态' }),
    ).toHaveAttribute('aria-current', 'page')
    await expect(page.getByRole('heading', { name: '服务健康' })).toBeVisible()
  })

  test('renders system categories and saves configuration', async ({
    page,
  }) => {
    await mockSettings(page)
    await page.goto('/app/platform/general')
    await expect(page.getByRole('heading', { name: '系统设置' })).toBeVisible()
    await expect(
      page.getByRole('navigation', { name: '系统设置分类' }),
    ).toBeVisible()
    await expect(
      page.getByRole('heading', { name: '平台默认值' }),
    ).toBeVisible()
    await expect(page.getByRole('button', { name: '保存修改' })).toBeDisabled()
    await page.getByLabel(/^平台名称/).fill('VERIX QA')
    await expect(page.getByText('待保存变更')).toBeVisible()
    await expect(page.getByText('VERIX QA', { exact: true })).toBeVisible()
    await page.getByRole('button', { name: '保存修改' }).click()
    await expect(
      page.getByRole('alertdialog', { name: '确认保存系统配置' }),
    ).toBeVisible()
    await page.getByRole('button', { name: '确认保存' }).click()
    await expect(page.getByText('系统配置已保存')).toBeVisible()
  })

  test('confirms security configuration changes', async ({ page }) => {
    await mockSettings(page)
    await page.goto('/app/platform/security')
    await expect(page.getByRole('heading', { name: '登录保护' })).toBeVisible()
    const threshold = page.getByLabel(/^登录失败阈值/)
    await threshold.fill('3')
    const request = page.waitForRequest(
      (r) => r.url().endsWith('/system/configuration') && r.method() === 'PUT',
    )
    await page.getByRole('button', { name: '保存修改' }).click()
    await expect(
      page.getByRole('alertdialog', { name: '确认安全配置变更' }),
    ).toBeVisible()
    await page.getByRole('button', { name: '确认保存' }).click()
    expect((await request).postDataJSON().confirm_security).toBe(true)
    await expect(page.getByText('系统配置已保存')).toBeVisible()
  })

  test('filters system categories and blocks direct access without permission', async ({
    page,
  }) => {
    await mockSettings(page)
    await page.unroute('**/api/v1/identity/refresh')
    await page.route('**/api/v1/identity/refresh', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          ...grant,
          user: {
            ...grant.user,
            is_admin: false,
            permissions: ['config:read'],
          },
        }),
      }),
    )
    await page.goto('/app/platform/general')
    await expect(page.getByRole('heading', { name: '系统设置' })).toBeVisible()
    await expect(page.getByRole('link', { name: '审计日志' })).toHaveCount(0)
    await expect(page.getByRole('button', { name: '保存修改' })).toHaveCount(0)
    await page.goto('/app/platform/audit')
    await expect(page.getByText('没有访问权限')).toBeVisible()
  })

  test('keeps the config draft on a version conflict', async ({ page }) => {
    await mockSettings(page)
    await page.route('**/api/v1/system/configuration', (route) => {
      if (route.request().method() === 'PUT') {
        return route.fulfill({
          status: 409,
          contentType: 'application/json',
          body: JSON.stringify({ code: 'conflict' }),
        })
      }
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(config),
      })
    })
    await page.goto('/app/platform/general')
    await page.getByLabel(/^平台名称/).fill('VERIX CONFLICT')
    await page.getByRole('button', { name: '保存修改' }).click()
    await page.getByRole('button', { name: '确认保存' }).click()
    await expect(
      page.getByText('配置已被其他人更新，请刷新后重新修改。'),
    ).toBeVisible()
    await expect(page.getByLabel(/^平台名称/)).toHaveValue('VERIX CONFLICT')
  })

  test('toggles a real schedule through confirmation', async ({ page }) => {
    await mockSettings(page)
    await page.goto('/app/platform/schedule')
    const request = page.waitForRequest(
      (r) =>
        r.url().endsWith('/tasks/schedules/maintenance.sessions') &&
        r.method() === 'PUT',
    )
    await page.getByRole('button', { name: '会话清理 操作' }).click()
    await page.getByRole('menuitem', { name: '停用调度' }).click()
    await expect(
      page.getByRole('alertdialog', { name: '停用调度' }),
    ).toBeVisible()
    await page.getByRole('button', { name: '确认', exact: true }).click()
    expect((await request).postDataJSON().enabled).toBe(false)
    await expect(page.getByText('调度状态已更新')).toBeVisible()
  })

  test('cancels a running platform task through confirmation', async ({
    page,
  }) => {
    await mockSettings(page)
    await page.route('**/api/v1/tasks?**', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          items: [{ ...task, status: 'running', progress: 42 }],
          total: 1,
          limit: 20,
          offset: 0,
        }),
      }),
    )
    await page.route('**/api/v1/tasks/task-1/cancel', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ ...task, status: 'cancel_requested' }),
      }),
    )
    await page.goto('/app/platform/tasks')
    await page.getByRole('button', { name: '会话清理 操作' }).click()
    await page.getByRole('menuitem', { name: '取消任务' }).click()
    await expect(
      page.getByRole('alertdialog', { name: '取消平台任务' }),
    ).toBeVisible()
    await page.getByRole('button', { name: '取消任务' }).last().click()
    await expect(page.getByText('已请求取消任务')).toBeVisible()
  })

  test('retries a failed platform task through confirmation', async ({
    page,
  }) => {
    await mockSettings(page)
    await page.route('**/api/v1/tasks?**', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          items: [{ ...task, status: 'failed', progress: 100 }],
          total: 1,
          limit: 20,
          offset: 0,
        }),
      }),
    )
    await page.route('**/api/v1/tasks/task-1/retry', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ ...task, status: 'queued', progress: 0 }),
      }),
    )
    await page.goto('/app/platform/tasks')
    await page.getByRole('button', { name: '会话清理 操作' }).click()
    await page.getByRole('menuitem', { name: '重试任务' }).click()
    await expect(
      page.getByRole('alertdialog', { name: '重试平台任务' }),
    ).toBeVisible()
    await page.getByRole('button', { name: '重试', exact: true }).click()
    await expect(page.getByText('已重新排队任务')).toBeVisible()
  })

  test('opens the system console category search with Ctrl K', async ({
    page,
  }) => {
    await mockSettings(page)
    await page.goto('/app/platform/health')
    await expect(page.getByRole('heading', { name: '服务健康' })).toBeVisible()
    await expect
      .poll(async () => {
        await page.evaluate(() => {
          document.dispatchEvent(
            new KeyboardEvent('keydown', {
              key: 'k',
              ctrlKey: true,
              bubbles: true,
            }),
          )
        })
        return page.getByRole('dialog', { name: '搜索或跳转' }).isVisible()
      })
      .toBe(true)
    await page.getByRole('option', { name: /系统参数/ }).click()
    await expect(page).toHaveURL(/\/app\/platform\/general$/)
    await expect(
      page.getByRole('heading', { name: '平台默认值' }),
    ).toBeVisible()
  })

  test('keeps config read-only for non-super-admin with config:update', async ({
    page,
  }) => {
    await mockSettings(page)
    await page.route('**/api/v1/identity/refresh', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          access_token: 'settings-token',
          expires_in: 300,
          user: {
            id: 'operator-user',
            username: 'operator',
            is_admin: false,
            permissions: ['system:read', 'config:read', 'config:update'],
          },
        }),
      }),
    )
    await page.goto('/app/platform/general')
    await expect(
      page.getByText('配置写入仅限超级管理员；当前账号可以查看但不能保存。'),
    ).toBeVisible()
    await expect(page.getByRole('button', { name: '保存修改' })).toHaveCount(0)
    await expect(page.getByLabel(/^平台名称/)).toBeDisabled()
  })

  test('submits a platform task and refreshes the list', async ({ page }) => {
    await mockSettings(page)
    await page.route('**/api/v1/tasks', (route) => {
      if (route.request().method() === 'POST') {
        return route.fulfill({
          status: 202,
          contentType: 'application/json',
          body: JSON.stringify({ ...task, status: 'queued', progress: 0 }),
        })
      }
      return route.continue()
    })
    await page.goto('/app/platform/tasks')
    await page.getByRole('button', { name: '提交任务' }).click()
    const drawer = page.getByRole('dialog', { name: '提交平台任务' })
    await expect(drawer).toBeVisible()
    await drawer.getByRole('button', { name: '提交任务' }).click()
    await expect(page.getByText('任务已提交')).toBeVisible()
  })

  test('passes accessibility scans for personal and platform settings', async ({
    page,
  }) => {
    await mockSettings(page)
    for (const path of [
      '/app/account',
      '/app/platform/health',
      '/app/platform/general',
      '/app/platform/security',
      '/app/platform/audit',
      '/app/platform/tasks',
      '/app/platform/schedule',
      '/app/platform/about',
    ]) {
      await page.goto(path)
      for (const theme of ['dark', 'light'] as const) {
        await page.evaluate(
          (value) => window.localStorage.setItem('verix-theme', value),
          theme,
        )
        await page.reload()
        const results = await new AxeBuilder({ page })
          .withTags(['wcag2a', 'wcag2aa'])
          .analyze()
        expect(results.violations).toEqual([])
      }
    }
  })

  test('renders audit, tasks, schedules, health and about from real-shaped APIs', async ({
    page,
  }) => {
    await mockSettings(page)
    await page.goto('/app/platform/audit')
    await expect(page.getByRole('heading', { name: '审计记录' })).toBeVisible()
    await expect(page.getByText('config.update')).toBeVisible()
    await page.getByRole('button', { name: '详情' }).click()
    await expect(page.getByRole('heading', { name: '详情' })).toBeVisible()
    await expect(page.getByText('事件 ID')).toBeVisible()

    await page.goto('/app/platform/tasks')
    await expect(page.getByText('会话清理')).toBeVisible()
    await page.getByRole('button', { name: '会话清理 操作' }).click()
    await page.getByRole('menuitem', { name: '查看详情' }).click()
    await expect(page.getByRole('heading', { name: '任务详情' })).toBeVisible()
    await expect(page.getByText('尝试记录')).toBeVisible()

    await page.goto('/app/platform/schedule')
    await expect(
      page.getByRole('heading', { name: '已注册调度' }),
    ).toBeVisible()
    await expect(page.getByText('1 小时')).toBeVisible()

    await page.goto('/app/platform/health')
    await expect(page.getByRole('heading', { name: '服务健康' })).toBeVisible()
    await expect(page.getByText('Task Worker', { exact: true })).toBeVisible()

    await page.goto('/app/platform/about')
    await expect(page.getByText('0.1.0', { exact: true })).toHaveCount(2)
  })
})
