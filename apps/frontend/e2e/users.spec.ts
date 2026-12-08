import AxeBuilder from '@axe-core/playwright'
import { expect, type Page } from '@playwright/test'

import { test } from './fixtures'

const adminPermissions = [
  'user:read',
  'user:create',
  'user:update',
  'user:assign',
  'user:status',
  'user:reset-password',
  'role:read',
  'permission:read',
]

const adminGrant = {
  access_token: 'users-fixture-token',
  expires_in: 300,
  user: {
    id: 'admin-user',
    username: 'admin',
    is_admin: true,
    permissions: adminPermissions,
  },
}

const operator = {
  id: 'operator-user',
  business_number: 'USR-0001',
  username: 'operator',
  display_name: 'Operator',
  enabled: true,
  created_at: '2026-12-07T08:00:00Z',
  roles: ['role-viewer'],
}

const roles = {
  roles: [
    {
      id: 'role-viewer',
      business_number: 'ROL-0001',
      name: 'system-viewer',
      display_name: '系统查看员',
      description: null,
      builtin: true,
      enabled: true,
      created_at: '2026-12-01T08:00:00Z',
      permissions: ['system:read'],
      user_count: 1,
      permission_count: 1,
    },
    {
      id: 'role-admin',
      business_number: 'ROL-0002',
      name: 'role-admin',
      display_name: '角色管理员',
      description: null,
      builtin: true,
      enabled: true,
      created_at: '2026-12-01T08:00:00Z',
      permissions: ['system:read', 'role:read', 'user:read'],
      user_count: 1,
      permission_count: 4,
    },
  ],
  permissions: ['system:read', 'role:read', 'user:read'],
  protected_permissions: ['system:read'],
  stats: { total: 2, enabled: 2, builtin: 2 },
  total: 2,
  limit: 20,
  offset: 0,
}

const permissionRows = [
  {
    code: 'user:read',
    name: '查看用户',
    module: '用户与权限',
    description: '查看用户列表与详情',
    protected: true,
    role_count: 2,
  },
  {
    code: 'role:read',
    name: '查看角色',
    module: '用户与权限',
    description: '查看角色与授权',
    protected: true,
    role_count: 2,
  },
]

async function mockUsers(
  page: Page,
  options: {
    empty?: boolean
    error?: boolean
    permissions?: string[]
    total?: number
  } = {},
) {
  const grant = {
    ...adminGrant,
    user: {
      ...adminGrant.user,
      is_admin: options.permissions ? false : adminGrant.user.is_admin,
      permissions: options.permissions ?? adminPermissions,
    },
  }
  const rows = options.empty ? [] : [operator]
  let created = false
  await page.route('**/api/v1/identity/refresh', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(grant),
    }),
  )
  await page.route('**/api/v1/identity/roles**', (route) => {
    const path = new URL(route.request().url()).pathname
    if (path.endsWith('/users')) {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify([
          {
            id: 'operator-user',
            business_number: 'USR-0001',
            username: 'operator',
            display_name: 'Operator',
            enabled: true,
          },
        ]),
      })
    }
    return route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(roles),
    })
  })
  await page.route('**/api/v1/identity/permissions', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(permissionRows),
    }),
  )
  await page.route('**/api/v1/identity/members/**', async (route) => {
    await route.fulfill({ status: 204, body: '' })
  })
  await page.route('**/api/v1/identity/users**', async (route) => {
    const request = route.request()
    const url = new URL(request.url())
    if (options.error && request.method() === 'GET') {
      await route.fulfill({
        status: 500,
        contentType: 'application/json',
        body: '{"code":"server_error"}',
      })
      return
    }
    if (request.method() === 'POST') {
      created = true
      await route.fulfill({
        status: 201,
        contentType: 'application/json',
        body: JSON.stringify({
          ...operator,
          id: 'new-user',
          business_number: 'USR-0002',
          username: 'newuser',
          display_name: 'New User',
          roles: [],
        }),
      })
      return
    }
    if (
      request.method() === 'PUT' &&
      url.pathname.endsWith('/password-reset')
    ) {
      await route.fulfill({ status: 204, body: '' })
      return
    }
    if (request.method() === 'PUT') {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(operator),
      })
      return
    }
    if (url.pathname.endsWith('/logins')) {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify([
          { occurred_at: '2026-12-07T08:00:00Z', success: true },
        ]),
      })
      return
    }
    if (/\/identity\/users\/[^/]+$/.test(url.pathname)) {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(operator),
      })
      return
    }
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        items: created
          ? [
              {
                ...operator,
                id: 'new-user',
                business_number: 'USR-0002',
                username: 'newuser',
                display_name: 'New User',
                roles: [],
              },
              ...rows,
            ]
          : rows,
        total: options.total ?? (created ? rows.length + 1 : rows.length),
        limit: 20,
        offset: 0,
      }),
    })
  })
}

test.describe('user management', () => {
  test('shows system settings navigation, real list and details', async ({
    page,
  }) => {
    await mockUsers(page)
    await page.goto('/app/settings/users')

    await expect(
      page.getByRole('heading', { name: '用户与权限' }),
    ).toBeVisible()
    await expect(page.getByText('Operator', { exact: true })).toBeVisible()
    await expect(page.getByRole('link', { name: '用户与权限' })).toBeVisible()
    await expect(
      page.getByRole('button', { name: '用户', exact: true }),
    ).toHaveAttribute('aria-pressed', 'true')
    await expect(
      page.getByRole('button', { name: '角色', exact: true }),
    ).toBeVisible()
    await expect(
      page.getByRole('button', { name: '权限', exact: true }),
    ).toBeVisible()
    await page.getByRole('button', { name: 'operator 操作' }).click()
    await page.getByRole('menuitem', { name: '查看详情' }).click()
    await expect(page.getByLabel('详情检查器')).toBeVisible()
    await expect(page.getByRole('heading', { name: '用户详情' })).toBeVisible()
    await expect(page.getByText('最近登录')).toBeVisible()
    await expect(page.getByText('成功')).toBeVisible()
    await page.getByRole('textbox', { name: '搜索用户' }).fill('operator')
    await page.getByRole('button', { name: '搜索', exact: true }).click()
    await page.waitForTimeout(450)
    await page.getByRole('link', { name: '系统查看员' }).click()
    await expect(page).toHaveURL(/\/app\/settings\/roles\?q=/)
    await expect(page).toHaveURL(/focus=1/)
    await expect(
      page.getByRole('button', { name: '角色', exact: true }),
    ).toHaveAttribute('aria-pressed', 'true')
    await expect(page.getByRole('heading', { name: '角色详情' })).toBeVisible()
  })

  test('sends search, status and pagination parameters', async ({ page }) => {
    await mockUsers(page, { total: 45 })
    await page.goto('/app/settings/users')
    await expect(page.getByText('Operator', { exact: true })).toBeVisible()
    await expect(
      page.getByRole('button', { name: /用户 45 个，启用 45/ }),
    ).toBeVisible()
    let searchRequests = 0
    page.on('request', (request) => {
      const url = new URL(request.url())
      if (
        url.pathname.endsWith('/identity/users') &&
        url.searchParams.has('q')
      ) {
        searchRequests += 1
      }
    })

    const searchRequest = page.waitForRequest((request) => {
      const url = new URL(request.url())
      return (
        url.pathname.endsWith('/identity/users') && url.searchParams.has('q')
      )
    })
    await page.getByRole('textbox', { name: '搜索用户' }).fill('operator')
    await page.getByRole('button', { name: '搜索', exact: true }).click()
    expect(new URL((await searchRequest).url()).searchParams.get('q')).toBe(
      'operator',
    )
    await page.waitForTimeout(500)
    expect(searchRequests).toBe(1)

    const statusRequest = page.waitForRequest((request) => {
      const url = new URL(request.url())
      return (
        url.pathname.endsWith('/identity/users') &&
        url.searchParams.get('enabled') === 'false'
      )
    })
    await page.getByRole('button', { name: '已停用' }).click()
    await statusRequest

    const pageRequest = page.waitForRequest((request) => {
      const url = new URL(request.url())
      return (
        url.pathname.endsWith('/identity/users') &&
        url.searchParams.get('offset') === '20'
      )
    })
    await page.getByRole('button', { name: '下一页' }).click()
    await pageRequest
  })

  test('creates a user and shows the one-time credential once', async ({
    page,
  }) => {
    await mockUsers(page)
    await page.goto('/app/settings/users')
    await page.getByRole('button', { name: '新建用户' }).click()
    await page.getByRole('textbox', { name: /^账号/ }).fill('newuser')
    await page.getByRole('textbox', { name: /^显示名称/ }).fill('New User')
    await page.getByRole('checkbox', { name: /system-viewer/ }).check()
    await page.getByRole('button', { name: '创建并生成凭据' }).click()

    await expect(
      page.getByRole('dialog', { name: '一次性设置凭据' }),
    ).toBeVisible()
    await expect(page.getByText(/^[a-f0-9]{64}$/)).toBeVisible()
    await expect(page.getByText(/\/recover\?username=newuser/)).toBeVisible()
    await expect(page.getByText('凭据仅显示一次')).toBeVisible()
  })

  test('edits a user, assigns roles and resets a credential', async ({
    page,
  }) => {
    await mockUsers(page)
    await page.goto('/app/settings/users')

    await page.getByRole('button', { name: 'operator 操作' }).click()
    await page.getByRole('menuitem', { name: '编辑用户' }).click()
    await expect(page.getByRole('dialog', { name: '编辑用户' })).toBeVisible()
    await page
      .getByRole('textbox', { name: /^显示名称/ })
      .fill('Updated Operator')
    await page.getByRole('button', { name: '保存' }).click()
    await expect(page.getByRole('dialog', { name: '编辑用户' })).toBeHidden()

    await page.getByRole('button', { name: 'operator 操作' }).click()
    await page.getByRole('menuitem', { name: '分配角色' }).click()
    await expect(page.getByRole('dialog', { name: '分配角色' })).toBeVisible()
    await page.getByRole('button', { name: '保存角色' }).click()
    await expect(page.getByRole('dialog', { name: '分配角色' })).toBeHidden()

    await page.getByRole('button', { name: 'operator 操作' }).click()
    await page.getByRole('menuitem', { name: '重置密码' }).click()
    await expect(
      page.getByRole('alertdialog', { name: '重置密码' }),
    ).toBeVisible()
    await page.getByRole('button', { name: '签发凭据' }).click()
    await expect(
      page.getByRole('dialog', { name: '一次性设置凭据' }),
    ).toBeVisible()
    await expect(page.getByText(/^[a-f0-9]{64}$/)).toBeVisible()
  })

  test('confirms disabling a user and sends the status request', async ({
    page,
  }) => {
    await mockUsers(page)
    await page.goto('/app/settings/users')
    const statusRequest = page.waitForRequest(
      (request) =>
        request.url().endsWith('/identity/members/operator-user/status') &&
        request.method() === 'PUT',
    )

    await page.getByRole('button', { name: 'operator 操作' }).click()
    await page.getByRole('menuitem', { name: '停用账号' }).click()
    await expect(
      page.getByRole('alertdialog', { name: '停用账号' }),
    ).toBeVisible()
    await page
      .getByRole('alertdialog')
      .getByRole('button', { name: '停用', exact: true })
      .click()
    expect((await statusRequest).postDataJSON()).toEqual({ enabled: false })
    await expect(page.getByText('账号已停用')).toBeVisible()
  })

  test('distinguishes empty and failed list states', async ({ page }) => {
    await mockUsers(page, { empty: true })
    await page.goto('/app/settings/users')
    await expect(page.getByText('没有匹配的用户')).toBeVisible()

    await page.unroute('**/api/v1/identity/users**')
    await mockUsers(page, { error: true })
    await page.reload()
    await expect(page.getByText('用户列表加载失败')).toBeVisible()
  })

  test('passes an automated accessibility scan in both themes', async ({
    page,
  }) => {
    await mockUsers(page)
    await page.goto('/app/settings/users')
    await expect(
      page.getByRole('heading', { name: '用户与权限' }),
    ).toBeVisible()

    for (const theme of ['dark', 'light'] as const) {
      await page.evaluate(
        (value) => window.localStorage.setItem('verix-theme', value),
        theme,
      )
      await page.reload()
      await expect(page.getByText('Operator', { exact: true })).toBeVisible()
      const results = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa'])
        .analyze()
      expect(results.violations).toEqual([])
    }
  })

  test('hides actions and blocks the route without real permission', async ({
    page,
  }) => {
    await mockUsers(page, { permissions: ['user:read'] })
    await page.goto('/app/settings/users')
    await expect(
      page.getByRole('heading', { name: '用户与权限' }),
    ).toBeVisible()
    await expect(page.getByRole('button', { name: '新建用户' })).toHaveCount(0)
    await expect(
      page.getByRole('button', { name: '用户', exact: true }),
    ).toBeVisible()

    await page.unroute('**/api/v1/identity/refresh')
    await page.route('**/api/v1/identity/refresh', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          ...adminGrant,
          user: { ...adminGrant.user, is_admin: false, permissions: [] },
        }),
      }),
    )
    await page.goto('/app/settings/users')
    await expect(page.getByText('没有访问权限')).toBeVisible()
    await expect(page.getByText('用户与权限')).toHaveCount(0)
  })
})
