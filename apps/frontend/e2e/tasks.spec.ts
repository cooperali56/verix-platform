import { mkdir } from 'node:fs/promises'
import { resolve } from 'node:path'

import AxeBuilder from '@axe-core/playwright'
import { expect, type Page } from '@playwright/test'

import { test } from './fixtures'

test.use({ trace: 'off', screenshot: 'off' })

async function signIn(
  page: Page,
  baseURL: string | undefined,
  username: string,
) {
  const password = process.env.VERIX_E2E_PASSWORD
  if (!baseURL || !password) throw new Error('Run with the integration stack')
  const response = await page.request.post('/api/v1/identity/login', {
    headers: { Origin: baseURL, 'X-Verix-CSRF': '1' },
    data: { username, password },
  })
  expect(response.status()).toBe(200)
}

test('runs a real maintenance task and inspects live results and schedules', async ({
  page,
  baseURL,
  browserName,
}) => {
  test.skip(!process.env.VERIX_E2E_URL, 'Requires the integration stack')
  await signIn(page, baseURL, `task-admin-${browserName}`)
  await page.setViewportSize({ width: 1366, height: 768 })
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.name))
  await page.goto('/tasks')
  await expect(
    page.getByRole('heading', { name: '执行记录', level: 1 }),
  ).toBeVisible()
  await expect(page.getByText('实时更新', { exact: true })).toBeVisible()
  const services = page.getByRole('region', { name: '执行服务' })
  await expect(services.getByText('Worker', { exact: true })).toBeVisible()
  await expect(services.getByText('RabbitMQ', { exact: true })).toBeVisible()

  await page.getByRole('button', { name: '运行任务', exact: true }).click()
  const dialog = page.getByRole('dialog')
  await dialog
    .getByRole('combobox', { name: '任务类型' })
    .selectOption('maintenance.health')
  await dialog.getByRole('button', { name: '加入队列' }).click()
  await expect(dialog.getByRole('heading', { name: '执行详情' })).toBeVisible()
  await expect(
    dialog.getByRole('heading', { name: '系统健康巡检' }),
  ).toBeVisible()
  await expect(dialog.getByRole('heading', { name: '执行结果' })).toBeVisible({
    timeout: 20_000,
  })
  await expect(dialog.getByRole('progressbar')).toHaveAttribute('value', '100')
  await expect(
    dialog.getByRole('table').getByText('已成功', { exact: true }),
  ).toBeVisible()
  await dialog.getByRole('button', { name: '关闭', exact: true }).click()
  await expect(dialog).toBeHidden()

  const evidence = resolve(import.meta.dirname, '../../../artifacts/p05-id')
  await Promise.all([
    page.waitForResponse((response) => {
      const url = new URL(response.url())
      return (
        url.pathname === '/api/v1/tasks' &&
        url.searchParams.get('status') === 'succeeded' &&
        response.ok()
      )
    }),
    page.getByRole('combobox', { name: '执行状态' }).selectOption('succeeded'),
  ])
  await expect(page).toHaveURL(/status=succeeded/)
  const healthRows = page
    .getByRole('table')
    .getByRole('button', { name: '系统健康巡检' })
  await expect(healthRows.first()).toBeVisible()
  if (browserName === 'chromium') {
    await mkdir(evidence, { recursive: true })
    await expect(page.getByText('任务已加入队列', { exact: true })).toBeHidden()
    await page.evaluate(() => document.fonts.ready.then(() => undefined))
    await expect(healthRows.first()).toBeVisible()
    await page.screenshot({
      path: resolve(evidence, 'tasks-light-zh-CN.png'),
      animations: 'disabled',
    })
  }
  await healthRows.first().focus()
  await healthRows.first().press('Enter')
  await expect(dialog.getByRole('heading', { name: '执行结果' })).toBeVisible()
  await dialog.getByRole('button', { name: '关闭', exact: true }).click()
  await expect(dialog).toBeHidden()
  await expect(healthRows.first()).toBeFocused()
  const taskNumber = (
    await page
      .getByRole('row')
      .filter({ has: page.getByRole('button', { name: '系统健康巡检' }) })
      .first()
      .getByRole('button', { name: /^复制 RUN-/ })
      .innerText()
  ).trim()
  const taskSearch = page.getByRole('searchbox', { name: '业务编号' })
  await taskSearch.fill(taskNumber.toLowerCase())
  await expect(page.getByRole('row')).toHaveCount(2)
  await expect(
    page.getByRole('button', { name: `复制 ${taskNumber}` }),
  ).toBeVisible()
  await taskSearch.clear()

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
    page.getByRole('heading', { name: 'Execution records', level: 1 }),
  ).toBeVisible()
  await page
    .getByRole('table')
    .getByRole('button', { name: 'Service health check' })
    .first()
    .click()
  await expect(
    dialog.getByRole('heading', { name: 'Execution details' }),
  ).toBeVisible()
  await expect(dialog.getByRole('heading', { name: 'Result' })).toBeVisible()
  if (browserName === 'chromium') {
    await page.evaluate(() => document.fonts.ready.then(() => undefined))
    await page.screenshot({
      path: resolve(evidence, 'task-detail-dark-en-US.png'),
      animations: 'disabled',
    })
  }
  await dialog.getByRole('button', { name: 'Close', exact: true }).click()

  const expand = page.getByRole('button', { name: 'Expand sidebar' })
  if (await expand.isVisible()) await expand.click()
  await page.getByRole('link', { name: 'Schedules', exact: true }).click()
  const scheduleNames = {
    chromium: 'Expired session cleanup',
    firefox: 'Expired reset credential cleanup',
    webkit: 'Audit retention cleanup',
  }
  const schedule = page
    .getByRole('row')
    .filter({ hasText: scheduleNames[browserName] })
  await schedule.getByRole('button', { name: 'Edit schedule' }).click()
  const enabled = dialog.getByRole('checkbox', { name: 'Enabled' })
  const initial = await enabled.isChecked()
  await enabled.setChecked(!initial)
  await dialog.getByRole('button', { name: 'Save schedule' }).click()
  await expect(
    schedule.getByRole('cell', {
      name: initial ? 'Disabled' : 'Enabled',
      exact: true,
    }),
  ).toBeVisible()
  await schedule.getByRole('button', { name: 'Edit schedule' }).click()
  await enabled.setChecked(initial)
  await dialog.getByRole('button', { name: 'Save schedule' }).click()
  await expect(
    schedule.getByRole('cell', {
      name: initial ? 'Enabled' : 'Disabled',
      exact: true,
    }),
  ).toBeVisible()
  if (browserName === 'chromium') {
    await expect(
      page.getByText('Schedule updated', { exact: true }).first(),
    ).toBeHidden()
    await page.evaluate(() => document.fonts.ready.then(() => undefined))
    await expect(schedule).toBeVisible()
    await page.screenshot({
      path: resolve(evidence, 'task-schedules-dark-en-US.png'),
      animations: 'disabled',
    })
  }
  await schedule.getByRole('button', { name: 'View runs' }).click()
  await expect(
    page.getByText(`Schedule: ${scheduleNames[browserName]}`),
  ).toBeVisible()
  await page.getByRole('button', { name: 'Clear schedule filter' }).click()
  await expect(
    page.getByRole('button', { name: 'Clear schedule filter' }),
  ).toHaveCount(0)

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

test('hides task navigation and rejects a viewer opening the task page', async ({
  page,
  baseURL,
  browserName,
}) => {
  test.skip(!process.env.VERIX_E2E_URL, 'Requires the integration stack')
  await signIn(page, baseURL, `task-viewer-${browserName}`)
  await page.goto('/tasks')
  await expect(page.getByRole('heading', { name: '无权访问' })).toBeVisible()
  await expect(page.getByRole('link', { name: '执行记录' })).toHaveCount(0)
  await expect(page.getByRole('link', { name: '定时调度' })).toHaveCount(0)
  await expect(page.getByRole('button', { name: '运行任务' })).toHaveCount(0)

  const operations = page.getByRole('button', { name: '平台管理', exact: true })
  if ((await operations.getAttribute('aria-expanded')) === 'false')
    await operations.click()
  const monitoring = page.getByRole('link', { name: '系统监控', exact: true })
  await monitoring.click()
  await expect(page).toHaveURL(/\/platform\/monitoring$/)
  await expect(page.getByRole('region', { name: '系统健康状态' })).toBeVisible()
  await expect(monitoring).toHaveAttribute('aria-current', 'page')
  await expect(page.getByRole('link', { name: '执行记录' })).toHaveCount(0)
  await expect(page.getByRole('link', { name: '定时调度' })).toHaveCount(0)

  await page.goto('/tasks?view=schedules')
  await expect(page.getByRole('heading', { name: '无权访问' })).toBeVisible()
})
