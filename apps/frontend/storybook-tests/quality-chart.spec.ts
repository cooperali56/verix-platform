import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'

test('chart point selection updates the detail and preserves table access', async ({
  page,
}) => {
  await page.goto(
    '/iframe.html?id=verix-quality-chart--default&viewMode=story&globals=locale:en-US;theme:dark',
  )
  const chart = page.getByRole('figure', { name: 'Quality' })
  await expect(chart.getByText('Passed 52')).toBeVisible()
  await chart.getByLabel('Run date').selectOption('1')
  await expect(chart.getByText('Passed 30')).toBeVisible()
  await chart.getByText('View data').press('Enter')
  await expect(chart.getByRole('table')).toBeVisible()
  await expect(chart.getByRole('cell', { name: '12/01' })).toBeVisible()
  const result = await new AxeBuilder({ page }).include('figure').analyze()
  expect(result.violations).toEqual([])
})

test('chart uses shared empty and error feedback', async ({ page }) => {
  await page.goto(
    '/iframe.html?id=verix-quality-chart--empty&viewMode=story&globals=locale:en-US',
  )
  await expect(
    page.getByText('There are no runs for the current filter.'),
  ).toBeVisible()
  await page.goto(
    '/iframe.html?id=verix-quality-chart--error&viewMode=story&globals=locale:en-US',
  )
  await expect(page.getByRole('alert')).toContainText('Metrics unavailable.')
})
