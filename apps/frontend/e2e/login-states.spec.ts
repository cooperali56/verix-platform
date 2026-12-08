import { mkdir } from 'node:fs/promises'
import { resolve } from 'node:path'

import { expect } from '@playwright/test'

import { test } from './fixtures'

const output = resolve(import.meta.dirname, '../../../artifacts/phase02.5')

const unauthorized = {
  status: 401,
  contentType: 'application/json',
  body: JSON.stringify({ code: 'unauthenticated', message: 'Unauthorized' }),
}

const grant = {
  access_token: 'ui-fixture-token',
  expires_in: 300,
  user: {
    id: '019a0000-0000-7000-8000-000000000001',
    username: 'operator',
    is_admin: false,
    permissions: [],
  },
}

test.describe('login state screenshots', () => {
  test.beforeEach(async ({ page, browserName }) => {
    test.skip(browserName !== 'chromium', 'chromium state screenshots')
    await page.route('**/api/v1/identity/refresh', (route) =>
      route.fulfill(unauthorized),
    )
    await mkdir(output, { recursive: true })
  })

  test('captures field validation', async ({ page }) => {
    await page.goto('/login')
    await page.getByRole('button', { name: '登录工作空间' }).click()
    await expect(page.getByText('请输入账号。')).toBeVisible()
    await page.screenshot({
      path: resolve(output, 'login-validation-dark.png'),
      animations: 'disabled',
    })
  })

  test('captures a login error', async ({ page }) => {
    await page.route('**/api/v1/identity/login', (route) =>
      route.fulfill(unauthorized),
    )
    await page.goto('/login')
    await page.getByLabel(/^账号/).fill('operator')
    await page.getByLabel(/^密码/).fill('wrong')
    await page.getByRole('button', { name: '登录工作空间' }).click()
    await expect(page.getByText('账号或密码不正确。')).toBeVisible()
    await page.screenshot({
      path: resolve(output, 'login-error-dark.png'),
      animations: 'disabled',
    })
  })

  test('captures the loading state', async ({ page }) => {
    await page.route('**/api/v1/identity/profile', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ username: 'operator', display_name: null }),
      }),
    )
    await page.route('**/api/v1/projects', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: '[]',
      }),
    )
    await page.route('**/api/v1/tasks**', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ items: [], total: 0, limit: 100, offset: 0 }),
      }),
    )
    await page.route('**/api/v1/identity/login', async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 1500))
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(grant),
      })
    })
    await page.goto('/login')
    await page.getByLabel(/^账号/).fill('operator')
    await page.getByLabel(/^密码/).fill('secret')
    await page.getByRole('button', { name: '登录工作空间' }).click()
    await expect(page.getByRole('button', { name: '正在验证' })).toBeVisible()
    await page.screenshot({
      path: resolve(output, 'login-loading-dark.png'),
      animations: 'disabled',
    })
    await expect(page).toHaveURL(/\/app$/)
  })
})
