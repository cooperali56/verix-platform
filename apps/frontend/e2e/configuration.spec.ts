import { mkdir } from 'node:fs/promises'
import { resolve } from 'node:path'

import AxeBuilder from '@axe-core/playwright'
import { expect } from '@playwright/test'

import { test } from './fixtures'

test.use({ trace: 'off', screenshot: 'off' })

test('edits configuration, warns on navigation and displays service status', async ({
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
  const pageErrors: string[] = []
  page.on('pageerror', (error) => pageErrors.push(error.name))
  await page.setViewportSize({ width: 1366, height: 768 })
  await page.goto('/system-settings')
  await expect(page.getByRole('heading', { name: '系统设置' })).toBeVisible()
  const platformName = page.getByLabel('平台名称')
  await expect(platformName).toBeVisible()
  const initial = await platformName.inputValue()
  await platformName.fill(`VERIX ${browserName}`)
  await expect(page.getByText('有未保存的修改')).toBeVisible()
  await page
    .getByRole('navigation', { name: '工作区', exact: true })
    .getByRole('link', { name: '工作台' })
    .click()
  const dialog = page.getByRole('dialog')
  await expect(
    dialog.getByRole('heading', { name: '有未保存的修改' }),
  ).toBeVisible()
  await dialog.getByRole('button', { name: '继续编辑' }).click()
  await expect(platformName).toHaveValue(`VERIX ${browserName}`)
  await page.getByRole('button', { name: '安全策略' }).click()
  const attempts = page.getByLabel('每分钟账号尝试次数')
  await expect(attempts).toHaveValue('5')
  await attempts.fill('4')
  await page.getByRole('button', { name: '保存配置' }).click()
  await expect(
    dialog.getByRole('heading', { name: '确认安全策略修改' }),
  ).toBeVisible()
  const output = resolve(import.meta.dirname, '../../../artifacts/p05-04')
  if (browserName === 'chromium') {
    await mkdir(output, { recursive: true })
    await page.evaluate(() => document.fonts.ready.then(() => undefined))
    await page.screenshot({
      path: resolve(output, 'security-light-zh-CN.png'),
      animations: 'disabled',
    })
    await dialog.getByRole('button', { name: '确认并保存' }).click()
    await expect(page.getByText('系统配置已保存。')).toBeVisible()
    await page.getByRole('button', { name: '恢复本组默认值' }).click()
    await page.getByRole('button', { name: '平台基础' }).click()
    await page.getByRole('button', { name: '恢复本组默认值' }).click()
    await page.getByRole('button', { name: '保存配置' }).click()
    await dialog.getByRole('button', { name: '确认并保存' }).click()
    await expect(platformName).toHaveValue('VERIX')
    await expect(page.getByRole('button', { name: '保存配置' })).toBeDisabled()
  } else {
    await dialog.getByRole('button', { name: '取消' }).click()
    await page.getByRole('button', { name: '平台基础' }).click()
    await platformName.fill(initial)
  }
  expect(
    (await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze())
      .violations,
  ).toEqual([])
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
    page.getByRole('heading', { name: 'System settings' }),
  ).toBeVisible()
  await expect(
    page.getByRole('button', { name: 'System status', exact: true }),
  ).toHaveCount(0)
  await page.goto('/system-monitoring')
  await expect(
    page.getByText('Platform version', { exact: true }),
  ).toBeVisible()
  await expect(page.getByText('0.1.0', { exact: true })).toHaveCount(2)
  await expect(page.getByText('Redis · Healthy', { exact: true })).toBeVisible()
  if (browserName === 'chromium') {
    await page.evaluate(() => document.fonts.ready.then(() => undefined))
    await page.screenshot({ path: resolve(output, 'status-dark-en-US.png') })
  }
  await page.setViewportSize({ width: 390, height: 800 })
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth))
    .toBeLessThanOrEqual(390)
  expect(pageErrors).toEqual([])
})
