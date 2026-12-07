import { mkdir } from 'node:fs/promises'
import { resolve } from 'node:path'

import AxeBuilder from '@axe-core/playwright'
import { expect } from '@playwright/test'

import { test } from './fixtures'

// Auth requests carry disposable credentials and tokens. Keep them out of test artifacts.
test.use({ trace: 'off', screenshot: 'off' })

test('signs in through the same-origin gateway, restores in two tabs, expires and signs out', async ({
  page,
  context,
  browserName,
  baseURL,
}) => {
  test.skip(
    !process.env.VERIX_E2E_URL,
    'Requires the disposable VERIX identity stack',
  )
  const password = process.env.VERIX_E2E_PASSWORD
  if (!password || !baseURL)
    throw new Error('Run the identity suite through the repository CI entry')
  const csrf = { Origin: baseURL, 'X-Verix-CSRF': '1' }
  const username = `p05-${browserName}`
  const authPath = '/api/v1/identity'
  await page.clock.install()
  await page.goto('/settings')
  await expect(page).toHaveURL(/\/login\?next=/)
  await expect(page.getByRole('heading', { name: '登录' })).toBeVisible()
  expect((await page.request.get(authPath + '/me')).status()).toBe(401)

  await page.getByLabel('用户名').fill(username)
  await page.getByLabel('密码', { exact: true }).fill('incorrect password')
  await page.getByRole('button', { name: '登录', exact: true }).click()
  await expect(page.getByRole('alert')).toHaveText('请检查用户名和密码后重试。')
  await page.getByLabel('密码', { exact: true }).fill(password)
  await page.getByLabel('密码', { exact: true }).press('Enter')
  await expect(
    page.getByRole('heading', { name: '界面偏好', exact: true }),
  ).toBeVisible()

  const cookie = (await context.cookies()).find(
    ({ name }) => name === 'verix_refresh',
  )
  expect(cookie?.httpOnly).toBe(true)
  expect(cookie?.sameSite).toBe('Strict')
  expect(
    await page.evaluate(() => ({
      cookie: document.cookie.includes('verix_refresh'),
      authKeys: [
        ...Object.keys(localStorage),
        ...Object.keys(sessionStorage),
      ].filter((key) => /auth|token|session/i.test(key)),
    })),
  ).toEqual({ cookie: false, authKeys: [] })

  const second = await context.newPage()
  await Promise.all([page.reload(), second.goto('/components')])
  await expect(
    page.getByRole('heading', { name: '界面偏好', exact: true }),
  ).toBeVisible()
  await expect(
    second.getByRole('heading', { name: '组件', exact: true }),
  ).toBeVisible()

  expect(
    (await page.request.post(authPath + '/logout', { headers: csrf })).status(),
  ).toBe(204)
  await page.clock.fastForward(310_000)
  await expect(page.getByRole('status')).toHaveText('会话已过期，请重新登录。')
  await second.close()
  await page.getByLabel('用户名').fill(username)
  await page.getByLabel('密码', { exact: true }).fill(password)
  await page.getByRole('button', { name: '登录', exact: true }).click()
  await expect(
    page.getByRole('button', { name: '个人中心', exact: true }),
  ).toBeVisible()
  const otherTab = await context.newPage()
  await otherTab.goto('/settings')
  await expect(
    otherTab.getByRole('heading', { name: '界面偏好', exact: true }),
  ).toBeVisible()
  await page.getByRole('button', { name: '个人中心', exact: true }).click()
  await page.getByRole('menuitem', { name: '退出登录' }).click()
  await expect(page.getByRole('heading', { name: '登录' })).toBeVisible()
  await expect(otherTab.getByRole('heading', { name: '登录' })).toBeVisible()
  await page.reload()
  await expect(page.getByRole('heading', { name: '登录' })).toBeVisible()
  expect(
    (
      await page.request.post(authPath + '/refresh', { headers: csrf })
    ).status(),
  ).toBe(401)
})

test('login supports both languages and themes, keyboard, laptop and mobile', async ({
  page,
  browserName,
}) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.name))
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text())
  })

  await page.setViewportSize({ width: 1366, height: 768 })
  await page.goto('/login')
  await expect(page).toHaveTitle(/VERIX/)
  await expect(page.getByRole('heading', { name: '登录' })).toBeVisible()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
  await page.getByLabel('用户名').focus()
  await page.keyboard.press('Tab')
  await expect(page.getByLabel('密码', { exact: true })).toBeFocused()
  // WebKit honors the OS setting that limits Tab to text fields.
  const showPassword = page.getByRole('button', { name: '显示密码' })
  await showPassword.focus()
  await expect(showPassword).toBeFocused()
  await page.keyboard.press('Space')
  await expect(page.locator('#password')).toHaveAttribute('type', 'text')
  await page.keyboard.press('Space')
  await expect(page.locator('#password')).toHaveAttribute('type', 'password')
  await page.getByRole('heading', { name: '登录' }).click()

  const destination = resolve(import.meta.dirname, '../../../artifacts/p05-01')
  if (browserName === 'chromium' && process.env.VERIX_E2E_URL) {
    await mkdir(destination, { recursive: true })
    await page.evaluate(() => document.fonts.ready.then(() => undefined))
    await page.screenshot({
      path: resolve(destination, 'login-light-zh-CN.png'),
    })
  }
  const scan = () =>
    new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze()
  expect((await scan()).violations).toEqual([])

  await page.getByRole('button', { name: '主题', exact: true }).click()
  await page.getByRole('menuitemradio', { name: '深色' }).click()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  await expect(page.getByRole('heading', { name: '登录' })).toBeVisible()
  await page.getByRole('button', { name: '语言', exact: true }).click()
  await page.getByRole('menuitemradio', { name: 'English' }).click()
  await expect(page.locator('html')).toHaveAttribute('lang', 'en-US')
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible()
  if (browserName === 'chromium' && process.env.VERIX_E2E_URL) {
    await page.evaluate(() => document.fonts.ready.then(() => undefined))
    await page.screenshot({
      path: resolve(destination, 'login-dark-en-US.png'),
    })
  }
  expect((await scan()).violations).toEqual([])

  for (const viewport of [
    { width: 1280, height: 800 },
    { width: 390, height: 700 },
  ]) {
    await page.setViewportSize(viewport)
    await expect(page.getByRole('button', { name: 'Sign in' })).toBeInViewport()
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(viewport.width)
  }
  await page.getByRole('button', { name: 'Theme', exact: true }).click()
  await page.getByRole('menuitemradio', { name: 'Light', exact: true }).click()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
  await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible()
  expect(errors).toEqual([])
})
