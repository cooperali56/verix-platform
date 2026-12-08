import { expect, type Page } from '@playwright/test'

import { test } from './fixtures'

const grant = {
  access_token: 'users-fixture-token',
  expires_in: 300,
  user: {
    id: 'admin-user',
    username: 'admin',
    is_admin: true,
    permissions: [
      'user:read',
      'user:create',
      'user:update',
      'user:assign',
      'user:status',
      'user:reset-password',
      'role:read',
      'permission:read',
    ],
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
      builtin: true,
      permissions: ['system:read'],
    },
    {
      id: 'role-admin',
      business_number: 'ROL-0002',
      name: 'role-admin',
      builtin: true,
      permissions: ['system:read', 'role:read', 'user:read'],
    },
  ],
  permissions: ['system:read', 'role:read', 'user:read'],
  protected_permissions: ['system:read'],
  stats: { total: 2, enabled: 2, builtin: 2 },
  total: 2,
  limit: 20,
  offset: 0,
}

async function mockUsers(page: Page, empty = false) {
  await page.route('**/api/v1/identity/refresh', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(grant),
    }),
  )
  await page.route('**/api/v1/identity/roles', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(roles),
    }),
  )
  await page.route('**/api/v1/identity/permissions', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify([
        {
          code: 'user:read',
          name: '查看用户',
          module: '用户与权限',
          description: '查看用户',
          protected: true,
          role_count: 1,
        },
        {
          code: 'role:read',
          name: '查看角色',
          module: '用户与权限',
          description: '查看角色',
          protected: false,
          role_count: 1,
        },
      ]),
    }),
  )
  await page.route('**/api/v1/identity/members/**', (route) =>
    route.fulfill({ status: 204, body: '' }),
  )
  await page.route('**/api/v1/identity/users**', async (route) => {
    const path = new URL(route.request().url()).pathname
    if (path.endsWith('/logins')) {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify([
          { occurred_at: '2026-12-07T08:00:00Z', success: true },
        ]),
      })
      return
    }
    if (/\/identity\/users\/[^/]+$/.test(path)) {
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
        items: empty ? [] : [operator],
        total: empty ? 0 : 1,
        limit: 20,
        offset: 0,
      }),
    })
  })
}

async function setTheme(page: Page, theme: 'dark' | 'light') {
  await page.evaluate(
    (value) => window.localStorage.setItem('verix-theme', value),
    theme,
  )
  await page.reload()
  await expect(page.getByRole('heading', { name: '用户与权限' })).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
}

test.describe('user management visual baselines', () => {
  test.skip(
    process.platform !== 'darwin',
    'macOS baselines are the current reference.',
  )

  test('1440 dark', async ({ page }) => {
    await mockUsers(page)
    await page.goto('/app/settings/users')
    await setTheme(page, 'dark')
    await expect(page.getByText('Operator', { exact: true })).toBeVisible()
    await expect(page).toHaveScreenshot('users-1440-dark.png', {
      fullPage: true,
    })
  })

  test('1440 light', async ({ page }) => {
    await mockUsers(page)
    await page.goto('/app/settings/users')
    await setTheme(page, 'light')
    await expect(page.getByText('Operator', { exact: true })).toBeVisible()
    await expect(page).toHaveScreenshot('users-1440-light.png', {
      fullPage: true,
    })
  })

  test('mobile dark', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await mockUsers(page)
    await page.goto('/app/settings/users')
    await setTheme(page, 'dark')
    await expect(page.getByText('Operator', { exact: true })).toBeVisible()
    await expect(page).toHaveScreenshot('users-mobile-dark.png', {
      fullPage: true,
    })
  })

  test('collapsed sidebar dark', async ({ page }) => {
    await mockUsers(page)
    await page.goto('/app/settings/users')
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
    await expect(page).toHaveScreenshot('users-collapsed-dark.png', {
      fullPage: true,
    })
  })

  test('create drawer dark', async ({ page }) => {
    await mockUsers(page)
    await page.goto('/app/settings/users')
    await setTheme(page, 'dark')
    await page.getByRole('button', { name: '新建用户' }).click()
    await expect(page.getByRole('dialog', { name: '新建用户' })).toBeVisible()
    await expect(page).toHaveScreenshot('users-create-dark.png', {
      fullPage: true,
    })
  })

  test('detail drawer dark', async ({ page }) => {
    await mockUsers(page)
    await page.goto('/app/settings/users')
    await setTheme(page, 'dark')
    await page.getByRole('button', { name: 'operator 操作' }).click()
    await page.getByRole('menuitem', { name: '查看详情' }).click()
    await expect(page.getByLabel('详情检查器')).toBeVisible()
    await expect(page.getByRole('heading', { name: '用户详情' })).toBeVisible()
    await expect(page.getByText('最近登录')).toBeVisible()
    await expect(page).toHaveScreenshot('users-detail-dark.png', {
      fullPage: true,
    })
  })

  test('edit drawer dark', async ({ page }) => {
    await mockUsers(page)
    await page.goto('/app/settings/users')
    await setTheme(page, 'dark')
    await page.getByRole('button', { name: 'operator 操作' }).click()
    await page.getByRole('menuitem', { name: '编辑用户' }).click()
    await expect(page.getByRole('dialog', { name: '编辑用户' })).toBeVisible()
    await expect(page).toHaveScreenshot('users-edit-dark.png', {
      fullPage: true,
    })
  })

  test('disable confirmation dark', async ({ page }) => {
    await mockUsers(page)
    await page.goto('/app/settings/users')
    await setTheme(page, 'dark')
    await page.getByRole('button', { name: 'operator 操作' }).click()
    await page.getByRole('menuitem', { name: '停用账号' }).click()
    await expect(
      page.getByRole('alertdialog', { name: '停用账号' }),
    ).toBeVisible()
    await expect(page).toHaveScreenshot('users-confirm-dark.png', {
      fullPage: true,
    })
  })

  test('empty state dark', async ({ page }) => {
    await mockUsers(page, true)
    await page.goto('/app/settings/users')
    await setTheme(page, 'dark')
    await expect(page.getByText('没有匹配的用户')).toBeVisible()
    await expect(page).toHaveScreenshot('users-empty-dark.png', {
      fullPage: true,
    })
  })
})
