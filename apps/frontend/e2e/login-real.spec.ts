import { expect } from '@playwright/test'

import { test } from './fixtures'

const username = process.env.VERIX_REAL_AUTH_USER
const password = process.env.VERIX_REAL_AUTH_PASSWORD

test.describe('real authentication', () => {
  test.skip(
    !username || !password || !process.env.VERIX_E2E_URL,
    'Requires a seeded VERIX integration stack (VERIX_E2E_URL + credentials).',
  )

  test('logs in, restores the session, logs out and rejects bad credentials', async ({
    page,
  }) => {
    if (!username || !password) throw new Error('Missing real auth credentials')

    await page.goto('/login')
    await expect(
      page.getByRole('heading', { name: '登录 VERIX' }),
    ).toBeVisible()
    await page.getByLabel(/^账号/).fill(username)
    await page.getByLabel(/^密码/).fill(password)
    await page.getByRole('button', { name: '登录' }).click()

    await expect(page).toHaveURL(/\/app$/)
    await expect(
      page.getByRole('heading', { name: '质量工程工作台' }),
    ).toBeVisible()
    await expect(page.getByText(username).first()).toBeVisible()

    await page.goto('/login')
    await expect(page).toHaveURL(/\/app$/)
    await expect(
      page.getByRole('heading', { name: '质量工程工作台' }),
    ).toBeVisible()

    await page.reload()
    await expect(
      page.getByRole('heading', { name: '质量工程工作台' }),
    ).toBeVisible()

    await page.getByRole('button', { name: '账号菜单' }).click()
    await page.getByRole('menuitem', { name: '退出登录' }).click()
    await expect(page).toHaveURL(/\/login$/)
    await expect(
      page.getByRole('heading', { name: '登录 VERIX' }),
    ).toBeVisible()

    await page.goto('/app')
    await expect(page).toHaveURL(/\/login$/)

    await page.getByLabel(/^账号/).fill(username)
    await page.getByLabel(/^密码/).fill(`${password}-wrong`)
    await page.getByRole('button', { name: '登录' }).click()
    await expect(page.getByText('账号或密码不正确。')).toBeVisible()
  })
})
