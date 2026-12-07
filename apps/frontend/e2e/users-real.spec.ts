import { expect } from '@playwright/test'

import { test } from './fixtures'

const username = process.env.VERIX_REAL_AUTH_USER
const password = process.env.VERIX_REAL_AUTH_PASSWORD

test.describe('real user management', () => {
  test.skip(
    !username || !password || !process.env.VERIX_E2E_URL,
    'Requires a seeded VERIX integration stack (VERIX_E2E_URL + admin credentials).',
  )

  test('creates a real user and activates it through a one-time credential', async ({
    page,
    browser,
    baseURL,
  }) => {
    if (!username || !password || !baseURL) {
      throw new Error('Missing real user fixture')
    }
    const candidate = `ui-user-${Date.now()}`
    const initialPassword = 'ui-test-password-123'

    await page.goto('/login')
    await page.getByLabel(/^账号/).fill(username)
    await page.getByLabel(/^密码/).fill(password)
    await page.getByRole('button', { name: '登录' }).click()
    await expect(page).toHaveURL(/\/app$/)

    await page.goto('/app/settings/users')
    await expect(page.getByRole('heading', { name: '系统设置' })).toBeVisible()
    await page.getByRole('button', { name: '新建用户' }).click()
    await page.getByRole('textbox', { name: /^账号/ }).fill(candidate)
    await page.getByRole('textbox', { name: /^显示名称/ }).fill('UI Test User')
    await page.getByRole('checkbox', { name: /system-viewer/ }).check()
    await page.getByRole('button', { name: '创建并生成凭据' }).click()

    const code = await page.getByText(/^[a-f0-9]{64}$/).textContent()
    expect(code).toMatch(/^[a-f0-9]{64}$/)

    const userContext = await browser.newContext()
    const userPage = await userContext.newPage()
    await userPage.goto(
      new URL(`/recover?username=${candidate}`, baseURL).toString(),
    )
    await userPage.getByLabel(/^一次性设置凭据/).fill(code ?? '')
    await userPage.getByLabel(/^新密码/).fill(initialPassword)
    await userPage.getByLabel(/^确认新密码/).fill(initialPassword)
    await userPage.getByRole('button', { name: '设置密码' }).click()
    await expect(userPage.getByText('密码已设置')).toBeVisible()

    await userPage.goto(new URL('/login', baseURL).toString())
    await userPage.getByLabel(/^账号/).fill(candidate)
    await userPage.getByLabel(/^密码/).fill(initialPassword)
    await userPage.getByRole('button', { name: '登录' }).click()
    await expect(userPage).toHaveURL(/\/app$/)
    await expect(
      userPage.getByRole('heading', { name: /你好，/ }),
    ).toBeVisible()
    await userContext.close()
  })
})
