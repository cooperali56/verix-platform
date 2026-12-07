import { mkdir } from 'node:fs/promises'
import { resolve } from 'node:path'

import AxeBuilder from '@axe-core/playwright'
import { expect } from '@playwright/test'

import { test } from './fixtures'

test.use({ trace: 'off', screenshot: 'off' })

test('filters audit events, opens a diff, switches language and theme, and exports', async ({
  page,
  baseURL,
  browserName,
}) => {
  test.skip(!process.env.VERIX_E2E_URL, 'Requires the integration stack')
  const password = process.env.VERIX_E2E_PASSWORD
  if (!baseURL || !password) throw new Error('Run with the integration stack')
  const login = await page.request.post('/api/v1/identity/login', {
    headers: { Origin: baseURL, 'X-Verix-CSRF': '1' },
    data: { username: `rbac-${browserName}`, password },
  })
  expect(login.status()).toBe(200)
  await page.setViewportSize({ width: 1366, height: 768 })
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.name))
  await page.goto('/audit')
  await expect(
    page.getByRole('heading', { level: 1, name: '审计日志' }),
  ).toBeVisible()
  await page
    .getByRole('combobox', { name: '模块', exact: true })
    .selectOption('rbac')
  await page
    .getByRole('combobox', { name: '事件类型', exact: true })
    .selectOption('role.create')
  await page
    .getByRole('combobox', { name: '结果', exact: true })
    .selectOption('success')
  await page.getByRole('button', { name: '应用筛选' }).click()
  const table = page.getByRole('table')
  const row = table.getByRole('button', { name: '创建角色' }).first()
  await expect(row).toBeVisible()
  const evidence = resolve(import.meta.dirname, '../../../artifacts/p05-05')
  if (browserName === 'chromium') {
    await mkdir(evidence, { recursive: true })
    await page.evaluate(() => document.fonts.ready.then(() => undefined))
    await page.screenshot({ path: resolve(evidence, 'audit-light-zh-CN.png') })
  }
  await row.focus()
  await row.press('Enter')
  const dialog = page.getByRole('dialog')
  await expect(dialog.getByRole('heading', { name: '审计详情' })).toBeVisible()
  await expect(dialog.getByRole('heading', { name: '变更后' })).toBeVisible()
  await dialog.getByRole('button', { name: '关闭' }).click()
  await expect(row).toBeFocused()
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
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  await expect(
    page.getByRole('heading', { level: 1, name: 'Audit log' }),
  ).toBeVisible()
  await table.getByRole('button', { name: 'Create role' }).first().click()
  await expect(dialog.getByRole('heading', { name: 'Before' })).toBeVisible()
  if (browserName === 'chromium') {
    await page.evaluate(() => document.fonts.ready.then(() => undefined))
    await page.screenshot({
      path: resolve(evidence, 'audit-detail-dark-en-US.png'),
      animations: 'disabled',
    })
  }
  await dialog.getByRole('button', { name: 'Close' }).click()
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Export NDJSON' }).click(),
  ])
  expect(download.suggestedFilename()).toBe('verix-audit.ndjson')
  await page.getByRole('button', { name: 'Sign-ins', exact: true }).click()
  await expect(
    page
      .getByRole('table')
      .getByRole('button', { name: 'Account sign-in' })
      .first(),
  ).toBeVisible()
  await page
    .getByRole('button', { name: 'Security events', exact: true })
    .click()
  await expect(page.getByRole('table')).toBeVisible()
  await page.setViewportSize({ width: 390, height: 800 })
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth))
    .toBeLessThanOrEqual(390)
  expect(
    (await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze())
      .violations,
  ).toEqual([])
  expect(errors).toEqual([])
})
