import { randomBytes } from 'node:crypto'
import { mkdir } from 'node:fs/promises'
import { resolve } from 'node:path'

import AxeBuilder from '@axe-core/playwright'
import { expect, type Page } from '@playwright/test'

import { test } from './fixtures'

test.use({ trace: 'off', screenshot: 'off' })

async function signIn(page: Page, origin: string, username: string) {
  const password = process.env.VERIX_E2E_PASSWORD
  if (!password) throw new Error('Run with the integration stack')
  const response = await page.request.post('/api/v1/identity/login', {
    headers: { Origin: origin, 'X-Verix-CSRF': '1' },
    data: { username, password },
  })
  expect(response.status()).toBe(200)
}

test('manages an account and redeems its one-time code', async ({
  page,
  baseURL,
  browserName,
  browser,
}) => {
  test.skip(!process.env.VERIX_E2E_URL, 'Requires the integration stack')
  if (!baseURL) throw new Error('Missing integration URL')
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.name))
  await signIn(page, baseURL, `rbac-${browserName}`)
  await page.setViewportSize({ width: 1366, height: 768 })
  await page.goto('/users')
  await expect(page.getByRole('heading', { name: '用户管理' })).toBeVisible()
  const username = `new-${browserName}`
  await page.getByRole('button', { name: '新增用户' }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel('用户名').fill(username)
  await dialog.getByLabel('显示名称').fill('Workspace member')
  await dialog.getByRole('button', { name: '新增用户' }).click()
  await expect(dialog.getByLabel('一次性凭据')).toBeVisible()
  const code = await dialog.getByLabel('一次性凭据').inputValue()
  await dialog.getByRole('button', { name: '关闭' }).click()
  await page.getByRole('searchbox', { name: '搜索用户' }).fill(username)
  await expect(
    page.getByRole('button', { name: username, exact: true }),
  ).toBeVisible()

  const userNumber = (
    await page
      .getByRole('row')
      .filter({ hasText: username })
      .getByRole('button', { name: /^复制 USR-/ })
      .innerText()
  ).trim()
  await page
    .getByRole('searchbox', { name: '搜索用户' })
    .fill(userNumber.toLowerCase())
  await expect(
    page.getByRole('row').filter({ hasText: username }),
  ).toBeVisible()
  await expect(page.getByRole('row')).toHaveCount(2)
  await page.getByRole('searchbox', { name: '搜索用户' }).fill(username)

  const output = resolve(import.meta.dirname, '../../../artifacts/p05-03')
  if (browserName === 'chromium') {
    await mkdir(output, { recursive: true })
    await page.getByRole('searchbox').clear()
    await expect(page.getByText('p05-chromium', { exact: true })).toBeVisible()
    await page.evaluate(() => document.fonts.ready.then(() => undefined))
    await page.screenshot({ path: resolve(output, 'users-light-zh-CN.png') })
    await page.getByRole('searchbox').fill(username)
  }

  await page.getByRole('button', { name: username, exact: true }).click()
  await dialog.getByLabel('显示名称').fill('Updated workspace member')
  await dialog
    .getByRole('button', { name: '保存修改', exact: true })
    .first()
    .click()
  await expect(dialog.getByLabel('显示名称')).toHaveValue(
    'Updated workspace member',
  )
  await dialog.getByRole('button', { name: '关闭' }).click()
  expect(
    (await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze())
      .violations,
  ).toEqual([])

  const member = await browser.newContext({ baseURL })
  try {
    const recovery = await member.newPage()
    await recovery.goto('/recover')
    await recovery.getByLabel('用户名').fill(username)
    await recovery.getByLabel('一次性凭据').fill(code)
    const password = randomBytes(24).toString('hex')
    await recovery.getByLabel('新密码', { exact: true }).fill(password)
    await recovery.getByLabel('确认新密码').fill(password)
    await recovery.getByRole('button', { name: '保存修改' }).click()
    await expect(recovery.getByRole('status')).toHaveText(
      '密码已设置，可以登录。',
    )
    await recovery.getByRole('link', { name: '返回登录' }).click()
    await recovery.getByLabel('用户名').fill(username)
    await recovery.getByLabel('密码', { exact: true }).fill(password)
    await recovery.getByRole('button', { name: '登录', exact: true }).click()
    await expect(
      recovery.getByRole('button', { name: '退出登录' }),
    ).toBeVisible()
    await recovery.goto('/users')
    await expect(
      recovery.getByRole('heading', { name: '无权访问' }),
    ).toBeVisible()
  } finally {
    await member.close()
  }
  expect(errors).toEqual([])
})

test('shows personal details, security and preferences in English dark mode', async ({
  page,
  baseURL,
  browserName,
  request,
}) => {
  test.skip(!process.env.VERIX_E2E_URL, 'Requires the integration stack')
  if (!baseURL) throw new Error('Missing integration URL')
  await signIn(page, baseURL, `rbac-assignee-${browserName}`)
  const abandoned = await request.post('/api/v1/identity/login', {
    headers: { Origin: baseURL, 'X-Verix-CSRF': '1' },
    data: {
      username: `rbac-assignee-${browserName}`,
      password: process.env.VERIX_E2E_PASSWORD,
    },
  })
  expect(abandoned.status()).toBe(200)
  await page.setViewportSize({ width: 1366, height: 768 })
  await page.goto('/profile')
  await expect(
    page.getByRole('heading', { name: '个人中心', level: 1 }),
  ).toBeVisible()
  await page.getByRole('button', { name: '关闭 Copilot' }).click()
  await page.getByRole('button', { name: '个人中心', exact: true }).click()
  await page
    .getByRole('menuitem', { name: '主题', exact: true })
    .press('ArrowRight')
  await page.getByRole('menuitemradio', { name: '深色' }).click()
  await page.getByRole('button', { name: '个人中心', exact: true }).click()
  await page
    .getByRole('menuitem', { name: '语言', exact: true })
    .press('ArrowRight')
  await page.getByRole('menuitemradio', { name: 'English' }).click()
  await expect(
    page.getByRole('heading', { name: 'My account', level: 1 }),
  ).toBeVisible()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  await expect(
    page.getByRole('button', { name: 'Revoke other sessions' }),
  ).toBeEnabled()
  if (browserName === 'chromium') {
    const output = resolve(import.meta.dirname, '../../../artifacts/p05-03')
    await mkdir(output, { recursive: true })
    await page.evaluate(() => document.fonts.ready.then(() => undefined))
    await page.screenshot({ path: resolve(output, 'profile-dark-en-US.png') })
  }
  await page.getByRole('button', { name: 'Revoke other sessions' }).click()
  await expect(
    page.getByRole('button', { name: 'Revoke other sessions' }),
  ).toBeDisabled()
  await expect(
    page.getByRole('heading', { name: 'Workspace preferences' }),
  ).toBeVisible()
  await page.setViewportSize({ width: 390, height: 800 })
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth))
    .toBeLessThanOrEqual(390)
  expect(
    (await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze())
      .violations,
  ).toEqual([])
})
