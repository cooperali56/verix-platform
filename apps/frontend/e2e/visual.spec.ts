import { expect } from '@playwright/test'

import { test } from './fixtures'

test.describe('design playground visual baselines', () => {
  test.beforeEach(async ({ page }) => {
    await page.route('**/api/v1/identity/refresh', (route) =>
      route.fulfill({
        status: 401,
        contentType: 'application/json',
        body: JSON.stringify({
          code: 'unauthenticated',
          message: 'Unauthorized',
        }),
      }),
    )
  })

  test.skip(
    process.platform !== 'darwin',
    'macOS baselines are the Phase 01 visual reference; Linux baselines remain pending.',
  )

  test('dark theme', async ({ page }) => {
    await page.goto('/design')
    await page.evaluate(() => {
      window.localStorage.setItem('verix-theme', 'dark')
    })
    await page.reload()
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
    await expect(
      page.getByRole('heading', { name: 'VERIX 设计系统' }),
    ).toBeVisible()
    await page.evaluate(() => document.fonts.ready)
    await expect(page).toHaveScreenshot('design-playground-dark.png', {
      fullPage: true,
    })
  })

  test('light theme', async ({ page }) => {
    await page.goto('/design')
    await page.evaluate(() => {
      window.localStorage.setItem('verix-theme', 'light')
    })
    await page.reload()
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
    await expect(
      page.getByRole('heading', { name: 'VERIX 设计系统' }),
    ).toBeVisible()
    await page.evaluate(() => document.fonts.ready)
    await expect(page).toHaveScreenshot('design-playground-light.png', {
      fullPage: true,
    })
  })
})
