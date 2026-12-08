import { expect } from '@playwright/test'

import { test } from './fixtures'

const unauthorized = {
  status: 401,
  contentType: 'application/json',
  body: JSON.stringify({ code: 'unauthenticated', message: 'Unauthorized' }),
}

async function settle(page: import('@playwright/test').Page) {
  await page.evaluate(() => {
    window.scrollTo(0, 0)
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur()
    }
  })
  await page.evaluate(() => document.fonts.ready)
}

test.describe('login visual baselines', () => {
  test.beforeEach(async ({ page }) => {
    await page.route('**/api/v1/identity/refresh', (route) =>
      route.fulfill(unauthorized),
    )
  })

  test.skip(
    process.platform !== 'darwin',
    'macOS baselines are the Phase 02 visual reference; Linux baselines remain pending.',
  )

  test('desktop dark theme', async ({ page }) => {
    await page.goto('/login')
    await page.evaluate(() =>
      window.localStorage.setItem('verix-theme', 'dark'),
    )
    await page.reload()
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
    await expect(
      page.getByRole('heading', { name: '欢迎回来。' }),
    ).toBeVisible()
    await settle(page)
    await expect(page).toHaveScreenshot('login-desktop-dark.png')
  })

  test('desktop light theme', async ({ page }) => {
    await page.goto('/login')
    await page.evaluate(() =>
      window.localStorage.setItem('verix-theme', 'light'),
    )
    await page.reload()
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
    await expect(
      page.getByRole('heading', { name: '欢迎回来。' }),
    ).toBeVisible()
    await settle(page)
    await expect(page).toHaveScreenshot('login-desktop-light.png')
  })

  test('mobile dark theme', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto('/login')
    await page.evaluate(() =>
      window.localStorage.setItem('verix-theme', 'dark'),
    )
    await page.reload()
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
    await expect(
      page.getByRole('heading', { name: '欢迎回来。' }),
    ).toBeVisible()
    await settle(page)
    await expect(page).toHaveScreenshot('login-mobile-dark.png')
  })

  test('mobile light theme', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto('/login')
    await page.evaluate(() =>
      window.localStorage.setItem('verix-theme', 'light'),
    )
    await page.reload()
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
    await expect(
      page.getByRole('heading', { name: '欢迎回来。' }),
    ).toBeVisible()
    await settle(page)
    await expect(page).toHaveScreenshot('login-mobile-light.png')
  })
})
