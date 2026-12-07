import { expect } from '@playwright/test'

import { test } from './fixtures'

const username = process.env.VERIX_REAL_AUTH_USER
const password = process.env.VERIX_REAL_AUTH_PASSWORD

test.describe('real home data', () => {
  test.skip(
    !username || !password || !process.env.VERIX_E2E_URL,
    'Requires a seeded VERIX integration stack (VERIX_E2E_URL + credentials).',
  )

  test('shows a real project created through the API and keeps the shell usable', async ({
    page,
    request,
    baseURL,
  }) => {
    if (!username || !password || !baseURL) {
      throw new Error('Missing real home fixture')
    }

    const projectName = `Home E2E ${Date.now()}`
    const login = await request.post('/api/v1/identity/login', {
      headers: {
        Origin: new URL(baseURL).origin,
        'X-Verix-CSRF': '1',
      },
      data: { username, password },
    })
    expect(login.ok()).toBe(true)
    const token = (await login.json()) as { access_token: string }
    const created = await request.post('/api/v1/projects', {
      headers: { Authorization: `Bearer ${token.access_token}` },
      data: { name: projectName },
    })
    expect(created.ok()).toBe(true)

    await page.goto('/login')
    await page.getByLabel(/^账号/).fill(username)
    await page.getByLabel(/^密码/).fill(password)
    await page.getByRole('button', { name: '登录' }).click()

    await expect(page).toHaveURL(/\/app$/)
    await expect(
      page.getByRole('heading', { name: '质量工程工作台' }),
    ).toBeVisible()
    await expect(page.getByText(username).first()).toBeVisible()

    await page.reload()
    await expect(
      page.getByRole('heading', { name: '质量工程工作台' }),
    ).toBeVisible()
    await expect(page.getByText(projectName)).toBeVisible()

    await page.getByRole('button', { name: '账号菜单' }).click()
    await page.getByRole('menuitem', { name: '退出登录' }).click()
    await expect(page).toHaveURL(/\/login$/)
  })
})
