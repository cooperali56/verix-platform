import AxeBuilder from '@axe-core/playwright'
import { expect } from '@playwright/test'

import { test } from './fixtures'

test.describe('design system playground', () => {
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

  test('applies, persists and restores both themes', async ({ page }) => {
    await page.goto('/design')
    await expect(
      page.getByRole('heading', { name: 'VERIX 设计系统' }),
    ).toBeVisible()
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')

    await page.getByRole('button', { name: '切换到浅色主题' }).click()
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')

    await page.reload()
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
    await expect(
      page.getByRole('button', { name: '切换到深色主题' }),
    ).toBeVisible()
  })

  test('supports keyboard and form-control states', async ({ page }) => {
    await page.goto('/design')

    const password = page.locator('#demo-password')
    await password.fill('verix-demo')
    await page.getByRole('button', { name: '显示密码' }).click()
    await expect(password).toHaveAttribute('type', 'text')
    await page.getByRole('button', { name: '隐藏密码' }).click()
    await expect(password).toHaveAttribute('type', 'password')

    const primary = page.getByRole('button', { name: '主要按钮' })
    await primary.focus()
    await expect(primary).toBeFocused()

    await page.getByRole('button', { name: '成功提示' }).click()
    const toast = page.getByRole('status').filter({ hasText: '保存成功' })
    await expect(toast).toBeVisible()
    await page.getByRole('button', { name: '关闭通知' }).click()
    await expect(toast).toBeHidden()
  })

  test('has no horizontal overflow on a narrow viewport', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto('/design')
    const overflow = await page.evaluate(
      () =>
        document.documentElement.scrollWidth -
        document.documentElement.clientWidth,
    )
    expect(overflow).toBeLessThanOrEqual(1)
  })

  test('passes the automated accessibility scan', async ({ page }) => {
    await page.goto('/design')
    const results = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa'])
      .analyze()
    expect(results.violations).toEqual([])
  })
})
