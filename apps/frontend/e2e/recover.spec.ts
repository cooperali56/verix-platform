import { expect } from '@playwright/test'

import { test } from './fixtures'

test.describe('account recovery', () => {
  test('sets a password with a one-time credential', async ({ page }) => {
    await page.route('**/api/v1/identity/refresh', (route) =>
      route.fulfill({ status: 401, body: '' }),
    )
    await page.route('**/api/v1/identity/recover', async (route) => {
      expect(route.request().postDataJSON()).toMatchObject({
        username: 'newuser',
        code: 'a'.repeat(64),
        new_password: 'a-secure-password-123',
      })
      await route.fulfill({ status: 204, body: '' })
    })

    await page.goto('/recover?username=newuser')
    await expect(
      page.getByRole('heading', { name: '设置账号密码' }),
    ).toBeVisible()
    await page.getByLabel(/^一次性设置凭据/).fill('a'.repeat(64))
    await page.getByLabel(/^新密码/).fill('a-secure-password-123')
    await page.getByLabel(/^确认新密码/).fill('a-secure-password-123')
    await page.getByRole('button', { name: '设置密码' }).click()

    await expect(page.getByText('密码已设置')).toBeVisible()
    await expect(page.getByRole('button', { name: '前往登录' })).toBeVisible()
  })

  test('rejects malformed credentials without calling the API', async ({
    page,
  }) => {
    let called = false
    await page.route('**/api/v1/identity/refresh', (route) =>
      route.fulfill({ status: 401, body: '' }),
    )
    await page.route('**/api/v1/identity/recover', (route) => {
      called = true
      return route.fulfill({ status: 204, body: '' })
    })
    await page.goto('/recover?username=newuser')
    await page.getByLabel(/^一次性设置凭据/).fill('bad')
    await page.getByLabel(/^新密码/).fill('short')
    await page.getByLabel(/^确认新密码/).fill('different')
    await page.getByRole('button', { name: '设置密码' }).click()
    await expect(page.getByText('请输入 64 位一次性设置凭据。')).toBeVisible()
    expect(called).toBe(false)
  })
})
