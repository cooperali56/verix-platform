import AxeBuilder from '@axe-core/playwright'
import { expect, type Page } from '@playwright/test'

import { test } from './fixtures'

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

const unauthorized = {
  status: 401,
  contentType: 'application/json',
  body: JSON.stringify({ code: 'unauthenticated', message: 'Unauthorized' }),
}

async function anonymous(page: Page) {
  await page.route('**/api/v1/identity/refresh', (route) =>
    route.fulfill(unauthorized),
  )
  // A successful UI fixture login lands on the real app shell, which reads
  // the profile and workspace data. Keep those calls local to the fixture so
  // the fake token cannot bounce the session back to /login.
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
}

test.describe('login page', () => {
  test.beforeEach(async ({ page }) => {
    await anonymous(page)
  })

  test('validates empty fields and focuses the account input', async ({
    page,
  }) => {
    await page.goto('/login')
    await expect(
      page.getByRole('heading', { name: '欢迎回来。' }),
    ).toBeVisible()

    await page.getByRole('button', { name: '登录工作空间' }).click()

    await expect(page.getByText('请输入账号。')).toBeVisible()
    await expect(page.getByText('请输入密码。')).toBeVisible()
    await expect(page.getByLabel(/^账号/)).toBeFocused()
  })

  test('toggles password visibility', async ({ page }) => {
    await page.goto('/login')
    await expect(page.getByLabel(/^账号/)).toHaveAttribute(
      'autocomplete',
      'username',
    )
    await expect(page.getByLabel(/^密码/)).toHaveAttribute(
      'autocomplete',
      'current-password',
    )
    const password = page.getByLabel(/^密码/)
    await password.fill('verix-demo')
    await expect(password).toHaveAttribute('type', 'password')

    await page.getByRole('button', { name: '显示密码' }).click()
    await expect(password).toHaveAttribute('type', 'text')
    await page.getByRole('button', { name: '隐藏密码' }).click()
    await expect(password).toHaveAttribute('type', 'password')
  })

  test('supports keyboard order and Enter submission with an internal redirect', async ({
    page,
  }) => {
    await page.route('**/api/v1/identity/login', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(grant),
      }),
    )
    await page.goto('/login?next=https://evil.example/steal')
    await expect(
      page.getByRole('heading', { name: '欢迎回来。' }),
    ).toBeVisible()

    const account = page.getByLabel(/^账号/)
    await account.focus()
    await page.keyboard.type('operator')
    await page.keyboard.press('Tab')
    await expect(page.getByLabel(/^密码/)).toBeFocused()
    await page.keyboard.type('secret')

    await page.getByRole('button', { name: '显示密码' }).focus()
    await expect(page.getByRole('button', { name: '显示密码' })).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(page.getByLabel(/^密码/)).toHaveAttribute('type', 'text')

    await page.getByRole('button', { name: '登录工作空间' }).focus()
    await expect(
      page.getByRole('button', { name: '登录工作空间' }),
    ).toBeFocused()
    await page.keyboard.press('Enter')

    await expect(page).toHaveURL(/\/app$/)
    await expect(
      page.getByRole('heading', { name: /欢迎回来，/ }),
    ).toBeVisible()
  })

  test('submits once while the first login request is pending', async ({
    page,
  }) => {
    let calls = 0
    await page.route('**/api/v1/identity/login', async (route) => {
      calls += 1
      await new Promise((resolve) => setTimeout(resolve, 2000))
      await route.fulfill(unauthorized)
    })
    await page.goto('/login')
    await page.getByLabel(/^账号/).fill('operator')
    await page.getByLabel(/^密码/).fill('secret')
    await page.getByRole('button', { name: '登录工作空间' }).click()
    await expect(page.getByRole('button', { name: '正在验证' })).toBeVisible()

    await page.keyboard.press('Enter')
    await page.waitForTimeout(300)
    expect(calls).toBe(1)

    await expect(page.getByText('账号或密码不正确。')).toBeVisible()
    await expect(page.getByLabel(/^账号/)).toBeEditable()
  })

  test('shows a generic invalid-credential error', async ({ page }) => {
    await page.route('**/api/v1/identity/login', (route) =>
      route.fulfill(unauthorized),
    )
    await page.goto('/login')
    await page.getByLabel(/^账号/).fill('operator')
    await page.getByLabel(/^密码/).fill('wrong')
    await page.getByRole('button', { name: '登录工作空间' }).click()

    await expect(page.getByText('账号或密码不正确。')).toBeVisible()
    await expect(page.getByText('登录失败')).toBeVisible()
  })

  test('shows a network failure message', async ({ page }) => {
    await page.route('**/api/v1/identity/login', (route) => route.abort())
    await page.goto('/login')
    await page.getByLabel(/^账号/).fill('operator')
    await page.getByLabel(/^密码/).fill('secret')
    await page.getByRole('button', { name: '登录工作空间' }).click()

    await expect(
      page.getByText('网络连接失败，请检查网络后重试。'),
    ).toBeVisible()
  })

  test('shows a server failure message', async ({ page }) => {
    await page.route('**/api/v1/identity/login', (route) =>
      route.fulfill({
        status: 500,
        contentType: 'application/json',
        body: JSON.stringify({
          code: 'server_error',
          message: 'Internal Server Error',
        }),
      }),
    )
    await page.goto('/login')
    await page.getByLabel(/^账号/).fill('operator')
    await page.getByLabel(/^密码/).fill('secret')
    await page.getByRole('button', { name: '登录工作空间' }).click()

    await expect(page.getByText('服务器暂时不可用，请稍后重试。')).toBeVisible()
  })

  test('redirects an already authenticated visitor to the protected entry', async ({
    page,
  }) => {
    await page.unroute('**/api/v1/identity/refresh')
    await page.route('**/api/v1/identity/refresh', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(grant),
      }),
    )
    await page.goto('/login')

    await expect(page).toHaveURL(/\/app$/)
    await expect(
      page.getByRole('heading', { name: /欢迎回来，/ }),
    ).toBeVisible()
  })

  test('redirects an anonymous visitor away from the protected entry', async ({
    page,
  }) => {
    await page.goto('/app')

    await expect(page).toHaveURL(/\/login$/)
    await expect(
      page.getByRole('heading', { name: '欢迎回来。' }),
    ).toBeVisible()
  })

  test('fits a mobile viewport without horizontal overflow', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto('/login')
    await expect(
      page.getByRole('heading', { name: '欢迎回来。' }),
    ).toBeVisible()

    const overflow = await page.evaluate(
      () =>
        document.documentElement.scrollWidth -
        document.documentElement.clientWidth,
    )
    expect(overflow).toBeLessThanOrEqual(1)
    await expect(page.getByLabel(/^账号/)).toBeVisible()
    await expect(
      page.getByRole('button', { name: '登录工作空间' }),
    ).toBeVisible()
  })

  test('fits the 320px viewport and keeps the form first', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 844 })
    await page.goto('/login')
    await expect(
      page.getByRole('heading', { name: '欢迎回来。' }),
    ).toBeVisible()

    const overflow = await page.evaluate(
      () =>
        document.documentElement.scrollWidth -
        document.documentElement.clientWidth,
    )
    expect(overflow).toBeLessThanOrEqual(1)
    await expect(page.getByLabel(/^账号/)).toBeVisible()
    await expect(
      page.getByRole('button', { name: '登录工作空间' }),
    ).toBeVisible()

    const formTop = await page
      .getByRole('heading', { name: '欢迎回来。' })
      .evaluate((node) => node.getBoundingClientRect().top)
    const heroTop = await page
      .getByRole('heading', { name: /让每一次验证/ })
      .evaluate((node) => node.getBoundingClientRect().top)
    expect(formTop).toBeLessThan(heroTop)
  })

  test('reflects Caps Lock, allows paste and keeps the phase concept interactive', async ({
    page,
  }) => {
    await page.goto('/login')
    const password = page.getByLabel(/^密码/)
    await password.focus()
    await page.keyboard.press('CapsLock')
    await page.keyboard.type('A')
    await expect(page.getByText('Caps Lock 已开启')).toBeVisible()

    await page.keyboard.press('CapsLock')
    await expect(page.getByText('Caps Lock 已开启')).toBeHidden()

    const pastePrevented = await password.evaluate((element) => {
      const event = new ClipboardEvent('paste', {
        bubbles: true,
        cancelable: true,
        clipboardData: new DataTransfer(),
      })
      return !element.dispatchEvent(event)
    })
    expect(pastePrevented).toBe(false)

    const design = page.getByRole('button', { name: /02 \/ DESIGN/ })
    await design.click()
    await expect(design).toHaveAttribute('aria-pressed', 'true')
    await expect(
      page.getByText('把验证目标组织成可执行、可复用的测试设计。'),
    ).toBeVisible()
  })

  test('opens access help with Escape and restores focus to the trigger', async ({
    page,
  }) => {
    await page.goto('/login')
    const trigger = page.getByRole('button', { name: '登录遇到问题？' })
    await trigger.click()

    const dialog = page.getByRole('dialog', { name: '无法登录？' })
    await expect(dialog).toBeVisible()
    await expect(page.getByRole('button', { name: '关闭' })).toBeFocused()

    await page.keyboard.press('Tab')
    await expect(page.getByRole('button', { name: '关闭' })).toBeFocused()

    await page.keyboard.press('Escape')
    await expect(dialog).toBeHidden()
    await expect(trigger).toBeFocused()
  })

  test('pauses ambient motion without blocking authentication', async ({
    page,
  }) => {
    await page.goto('/login')
    const toggle = page.getByRole('button', { name: /动效/ })
    await toggle.click()

    await expect(toggle).toHaveAttribute('aria-pressed', 'true')
    await expect(page.locator('svg[data-motion]')).toHaveAttribute(
      'data-motion',
      'off',
    )
    await expect(page.getByLabel(/^账号/)).toBeEditable()
    await expect(page.getByLabel(/^密码/)).toBeEditable()
  })

  test('passes an automated accessibility scan in both themes', async ({
    page,
  }) => {
    await page.goto('/login')
    await expect(
      page.getByRole('heading', { name: '欢迎回来。' }),
    ).toBeVisible()

    for (const theme of ['dark', 'light'] as const) {
      await page.evaluate(
        (value) => window.localStorage.setItem('verix-theme', value),
        theme,
      )
      await page.reload()
      await expect(page.locator('html')).toHaveAttribute('data-theme', theme)
      const results = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa'])
        .analyze()
      expect(results.violations).toEqual([])
    }
  })

  test('persists the selected theme after reload', async ({ page }) => {
    await page.goto('/login')
    await page.evaluate(() =>
      window.localStorage.setItem('verix-theme', 'dark'),
    )
    await page.reload()
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')

    await page.getByRole('button', { name: '切换到浅色主题' }).click()
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
    await page.reload()
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
  })
})
