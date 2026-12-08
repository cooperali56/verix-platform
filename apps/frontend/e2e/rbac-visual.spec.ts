import { expect, type Page } from '@playwright/test'

import { test } from './fixtures'

const grant = {
  access_token: 'rbac-visual',
  expires_in: 300,
  user: {
    id: 'admin-user',
    username: 'admin',
    is_admin: true,
    permissions: [
      'user:read',
      'role:read',
      'role:create',
      'role:update',
      'role:delete',
      'permission:read',
    ],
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
  permissions: ['user:read', 'role:read', 'role:update', 'system:read'],
  protected_permissions: ['user:read'],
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

async function mock(page: Page) {
  await page.route('**/api/v1/identity/refresh', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(grant),
    }),
  )
  await page.route('**/api/v1/identity/roles**', async (route) => {
    const path = new URL(route.request().url()).pathname
    if (path.endsWith('/users')) {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify([
          {
            id: 'u1',
            business_number: 'USR-0001',
            username: 'operator',
            display_name: 'Operator',
            enabled: true,
          },
        ]),
      })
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
            id: 'u1',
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

async function setTheme(page: Page, theme: 'dark' | 'light', heading: string) {
  await page.evaluate(
    (value) => window.localStorage.setItem('verix-theme', value),
    theme,
  )
  await page.reload()
  await expect(page.getByRole('heading', { name: heading })).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
}

test.describe('RBAC visual baselines', () => {
  test.skip(
    process.platform !== 'darwin',
    'macOS baselines are the current reference.',
  )

  for (const theme of ['dark', 'light'] as const) {
    test(`roles 1440 ${theme}`, async ({ page }) => {
      await mock(page)
      await page.goto('/app/settings/roles')
      await setTheme(page, theme, '用户与权限')
      await expect(page.getByText('测试工程师')).toBeVisible()
      await expect(page).toHaveScreenshot(`roles-1440-${theme}.png`, {
        fullPage: true,
      })
    })

    test(`permissions 1440 ${theme}`, async ({ page }) => {
      await mock(page)
      await page.goto('/app/settings/permissions')
      await setTheme(page, theme, '用户与权限')
      await expect(page.getByText('查看用户')).toBeVisible()
      await expect(page).toHaveScreenshot(`permissions-1440-${theme}.png`, {
        fullPage: true,
      })
    })
  }

  test('role editor dark', async ({ page }) => {
    await mock(page)
    await page.goto('/app/settings/roles')
    await setTheme(page, 'dark', '用户与权限')
    await page.getByRole('button', { name: '新建角色' }).click()
    await expect(page.getByRole('dialog', { name: '新建角色' })).toBeVisible()
    await expect(page).toHaveScreenshot('roles-create-dark.png', {
      fullPage: true,
    })
  })

  test('permission detail dark', async ({ page }) => {
    await mock(page)
    await page.goto('/app/settings/permissions')
    await setTheme(page, 'dark', '用户与权限')
    await page.getByRole('button', { name: '详情' }).first().click()
    await expect(page.getByLabel('详情检查器')).toBeVisible()
    await expect(page.getByRole('heading', { name: '权限详情' })).toBeVisible()
    await expect(page).toHaveScreenshot('permissions-detail-dark.png', {
      fullPage: true,
    })
  })
})
