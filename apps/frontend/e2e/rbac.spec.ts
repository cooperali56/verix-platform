import AxeBuilder from '@axe-core/playwright'
import { expect, type Page } from '@playwright/test'

import { test } from './fixtures'

const permissions = [
  'user:read',
  'user:create',
  'user:update',
  'user:assign',
  'user:status',
  'user:reset-password',
  'role:read',
  'role:create',
  'role:update',
  'role:delete',
  'permission:read',
  'system:read',
]

const grant = {
  access_token: 'rbac-fixture-token',
  expires_in: 300,
  user: {
    id: 'admin-user',
    username: 'admin',
    is_admin: true,
    permissions,
  },
}

const roles = {
  roles: [
    {
      id: 'role-super',
      business_number: 'ROL-0001',
      name: 'super-admin',
      display_name: '超级管理员',
      description: '平台内置最高权限角色',
      builtin: true,
      enabled: true,
      created_at: '2026-12-01T13:45:00Z',
      permissions: ['user:read', 'role:read', 'role:update'],
      user_count: 1,
      permission_count: 3,
    },
    {
      id: 'role-qa',
      business_number: 'ROL-0002',
      name: 'qa-engineer',
      display_name: '测试工程师',
      description: '维护测试资产并执行测试任务',
      builtin: false,
      enabled: true,
      created_at: '2026-12-01T14:51:00Z',
      permissions: ['system:read', 'role:read'],
      user_count: 2,
      permission_count: 2,
    },
  ],
  permissions,
  protected_permissions: ['user:read', 'role:update'],
  stats: { total: 2, enabled: 2, builtin: 1 },
  total: 2,
  limit: 20,
  offset: 0,
}

const permissionCatalog = [
  {
    code: 'user:read',
    name: '查看用户',
    module: '用户与权限',
    description: '读取账号列表、详情与登录记录',
    protected: true,
    role_count: 1,
  },
  {
    code: 'role:read',
    name: '查看角色',
    module: '用户与权限',
    description: '读取角色、授权与关联用户',
    protected: false,
    role_count: 2,
  },
  {
    code: 'role:update',
    name: '编辑角色',
    module: '用户与权限',
    description: '修改角色资料、状态与权限授权',
    protected: false,
    role_count: 1,
  },
  {
    code: 'system:read',
    name: '查看系统状态',
    module: '系统设置',
    description: '读取健康检查与系统运行状态',
    protected: false,
    role_count: 1,
  },
]

async function mockRbac(page: Page) {
  await page.route('**/api/v1/identity/refresh', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(grant),
    }),
  )
  await page.route('**/api/v1/identity/roles**', async (route) => {
    const request = route.request()
    const path = new URL(request.url()).pathname
    if (path.endsWith('/users')) {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify([
          {
            id: 'user-1',
            business_number: 'USR-0001',
            username: 'operator',
            display_name: 'Operator',
            enabled: true,
          },
        ]),
      })
      return
    }
    if (path.endsWith('/status')) {
      await route.fulfill({ status: 204, body: '' })
      return
    }
    if (request.method() === 'POST') {
      await route.fulfill({
        status: 201,
        contentType: 'application/json',
        body: JSON.stringify(roles.roles[1]),
      })
      return
    }
    if (request.method() === 'PUT' || request.method() === 'DELETE') {
      await route.fulfill({ status: 204, body: '' })
      return
    }
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(roles),
    })
  })
  await page.route('**/api/v1/identity/users**', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        items: [
          {
            id: 'user-1',
            business_number: 'USR-0001',
            username: 'operator',
            display_name: 'Operator',
            enabled: true,
            created_at: '2026-12-01T08:00:00Z',
            roles: ['role-qa'],
          },
        ],
        total: 1,
        limit: 20,
        offset: 0,
      }),
    }),
  )
  await page.route('**/api/v1/identity/permissions/*', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        permission: permissionCatalog[0],
        roles: [
          {
            id: 'role-super',
            name: 'super-admin',
            display_name: '超级管理员',
            builtin: true,
            enabled: true,
          },
        ],
      }),
    }),
  )
  await page.route('**/api/v1/identity/permissions', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(permissionCatalog),
    }),
  )
}

test.describe('role and permission management', () => {
  test('redirects the settings index to the first authorized view', async ({
    page,
  }) => {
    await mockRbac(page)
    await page.route('**/api/v1/identity/refresh', (route) =>
      route.fulfill({
        json: {
          ...grant,
          user: { ...grant.user, is_admin: false, permissions: ['role:read'] },
        },
      }),
    )

    await page.goto('/app/settings')

    await expect(page).toHaveURL(/\/app\/settings\/roles$/)
    await expect(page.getByText('测试工程师')).toBeVisible()
  })

  test('shows role tabs, list, detail and status action', async ({ page }) => {
    await mockRbac(page)
    await page.goto('/app/settings/roles')
    await expect(
      page.getByRole('heading', { name: '用户与权限' }),
    ).toBeVisible()
    await expect(page.getByText('测试工程师')).toBeVisible()
    await expect(
      page.getByRole('button', { name: '角色', exact: true }),
    ).toHaveAttribute('aria-pressed', 'true')

    await page.getByRole('button', { name: '测试工程师 操作' }).click()
    await page.getByRole('menuitem', { name: '查看详情' }).click()
    await expect(page.getByLabel('详情检查器')).toBeVisible()
    await expect(page.getByRole('heading', { name: '角色详情' })).toBeVisible()
    await expect(page.getByText('Operator')).toBeVisible()
    await page.getByRole('button', { name: '关闭详情' }).click()

    const statusRequest = page.waitForRequest(
      (request) =>
        request.url().endsWith('/identity/roles/role-qa/status') &&
        request.method() === 'PUT',
    )
    await page.getByRole('button', { name: '测试工程师 操作' }).click()
    await page.getByRole('menuitem', { name: '停用角色' }).click()
    await expect(
      page.getByRole('alertdialog', { name: '停用角色' }),
    ).toBeVisible()
    await page.getByRole('button', { name: '确认', exact: true }).click()
    expect((await statusRequest).postDataJSON()).toEqual({ enabled: false })
    await expect(page.getByText('角色已停用')).toBeVisible()
  })

  test('creates a custom role with selected permissions', async ({ page }) => {
    await mockRbac(page)
    await page.goto('/app/settings/roles')
    await page.getByRole('button', { name: '新建角色' }).click()
    await expect(page.getByRole('dialog', { name: '新建角色' })).toBeVisible()
    await page.getByLabel(/^角色标识/).fill('qa-lead')
    await page.getByLabel(/^显示名称/).fill('测试负责人')
    await page.getByRole('checkbox', { name: /查看角色/ }).check()
    const request = page.waitForRequest(
      (r) => r.url().endsWith('/identity/roles') && r.method() === 'POST',
    )
    await page.getByRole('button', { name: '保存角色' }).click()
    const body = (await request).postDataJSON()
    expect(body.name).toBe('qa-lead')
    expect(body.display_name).toBe('测试负责人')
    expect(body.permissions).toContain('role:read')
    await expect(page.getByText('角色已保存')).toBeVisible()
  })

  test('passes automated accessibility scans for both pages and themes', async ({
    page,
  }) => {
    await mockRbac(page)
    for (const path of ['/app/settings/roles', '/app/settings/permissions']) {
      await page.goto(path)
      await expect(
        page.getByRole('heading', { name: '用户与权限' }),
      ).toBeVisible()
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

  test('blocks direct permission access without permission:read', async ({
    page,
  }) => {
    await page.route('**/api/v1/identity/refresh', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          ...grant,
          user: {
            ...grant.user,
            is_admin: false,
            permissions: ['role:read'],
          },
        }),
      }),
    )
    await page.goto('/app/settings/permissions')
    await expect(page.getByText('没有访问权限')).toBeVisible()
    await expect(
      page.getByRole('button', { name: '权限', exact: true }),
    ).toHaveCount(0)
  })

  test('shows permission catalog, module filter and role relationships', async ({
    page,
  }) => {
    await mockRbac(page)
    await page.goto('/app/settings/permissions')
    await expect(
      page.getByRole('heading', { name: '用户与权限' }),
    ).toBeVisible()
    await expect(page.getByText('查看用户')).toBeVisible()
    await page
      .getByRole('combobox', { name: '所属模块' })
      .selectOption('系统设置')
    await expect(page.getByText('查看系统状态')).toBeVisible()
    await expect(page.getByText('查看角色')).toHaveCount(0)
    await page.getByRole('button', { name: '详情' }).first().click()
    await expect(page.getByLabel('详情检查器')).toBeVisible()
    await expect(page.getByRole('heading', { name: '权限详情' })).toBeVisible()
    await expect(page.getByText('超级管理员')).toBeVisible()
  })
})
