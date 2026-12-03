import { expect } from '@playwright/test'

import { test } from './fixtures'

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() =>
    localStorage.setItem('verix-language', 'zh-CN'),
  )
  const user = {
    id: 'playground-fixture',
    username: 'playground-fixture',
    is_admin: false,
    permissions: ['frontend_asset:read'],
  }
  await page.route('**/api/v1/identity/refresh', (route) =>
    route.fulfill({
      json: { access_token: 'fixture', expires_in: 300, user },
    }),
  )
  await page.route('**/api/v1/identity/me', (route) =>
    route.fulfill({ json: user }),
  )
})

test('quality gallery filters metrics and renders empty and failure states', async ({
  page,
}) => {
  await page.goto('/frontend-assets?section=visualization')
  const gallery = page.getByRole('region', { name: '质量指标实验台' })
  await expect(gallery.getByRole('figure')).toHaveCount(8)
  const chart = gallery.getByRole('figure', { name: '折线图' })
  await expect(chart.getByText('通过 103')).toBeVisible()
  await gallery.getByLabel('运行组').selectOption('nightly')
  await expect(chart.getByText('通过 215')).toBeVisible()
  await gallery.getByLabel('时间段').selectOption('5')
  await expect(chart.getByLabel('运行日期').getByRole('option')).toHaveCount(5)
  await gallery.getByLabel('数据状态').selectOption('empty')
  await expect(gallery.getByText('当前筛选范围没有运行记录。')).toBeVisible()
  await gallery.getByLabel('数据状态').selectOption('error')
  await expect(gallery.getByRole('alert')).toContainText('无法获取运行指标。')
  await gallery.getByRole('button', { name: '重置' }).click()
  await expect(gallery.getByRole('figure')).toHaveCount(8)
})

test('pattern lab archives and restores selections and stops streaming locally', async ({
  page,
}) => {
  const writes: string[] = []
  page.on('request', (request) => {
    if (
      request.method() !== 'GET' &&
      !request.url().endsWith('/identity/refresh')
    )
      writes.push(request.url())
  })
  await page.goto('/frontend-assets?section=patterns')
  const lab = page.getByRole('region', { name: '交互实验室' })
  const table = lab.getByRole('table')
  await table.getByRole('checkbox', { name: '选择 Payments' }).check()
  await lab.getByRole('button', { name: '归档选中项' }).click()
  await expect(
    table.getByRole('cell', { name: 'Payments', exact: true }),
  ).toHaveCount(0)
  await lab.getByRole('button', { name: '撤销' }).click()
  await expect(
    table.getByRole('cell', { name: 'Payments', exact: true }),
  ).toBeVisible()
  await lab.getByRole('button', { name: '重做' }).click()
  await expect(
    table.getByRole('cell', { name: 'Payments', exact: true }),
  ).toHaveCount(0)
  await lab.getByRole('button', { name: '开始生成' }).click()
  await expect(lab.getByText('已读取发布运行记录。')).toBeVisible()
  await lab.getByRole('button', { name: '停止生成' }).click()
  await expect(lab.getByRole('status')).toHaveText('生成已停止')
  await expect(lab.getByRole('button', { name: '停止生成' })).toBeDisabled()
  const order = lab.getByRole('region', { name: '列表排序' })
  await order.getByRole('button', { name: '上移 Payments' }).press('Space')
  await expect(order.getByRole('listitem')).toHaveText([
    'Sign-in',
    'Payments',
    'Search',
  ])
  await order
    .getByRole('listitem')
    .last()
    .dragTo(order.getByRole('listitem').first())
  await expect(order.getByRole('listitem')).toHaveText([
    'Search',
    'Sign-in',
    'Payments',
  ])
  expect(writes).toEqual([])
})
