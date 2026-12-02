import { expect } from '@playwright/test'

import { test } from './fixtures'

test.use({ trace: 'off', screenshot: 'off' })

test('reads live health and a heartbeat from the same origin', async ({
  page,
  browserName,
  baseURL,
}) => {
  test.skip(
    !process.env.VERIX_E2E_URL,
    'Requires the running VERIX integration stack',
  )
  const password = process.env.VERIX_E2E_PASSWORD
  if (!password || !baseURL)
    throw new Error('Run through the repository integration entry')
  const login = await page.request.post('/api/v1/identity/login', {
    headers: { Origin: baseURL, 'X-Verix-CSRF': '1' },
    data: { username: `p05-${browserName}`, password },
  })
  expect(login.status()).toBe(200)
  await page.goto('/')
  const health = page.getByRole('region', { name: '系统健康状态' })
  await expect(health.getByText('系统正常', { exact: true })).toBeVisible()
  await expect(health.getByText('实时通道已连接')).toBeVisible()
  await expect(health.getByText('Redis · 正常')).toBeVisible()
  const request = page.waitForResponse(
    (response) =>
      response.url().endsWith('/api/v1/system/health') && response.ok(),
  )
  await health.getByRole('button', { name: '刷新状态' }).click()
  const response = await request
  expect(new URL(response.url()).origin).toBe(new URL(page.url()).origin)
  expect(response.headers()['x-request-id']).toBeTruthy()
  await expect(page.getByText('系统状态已刷新')).toBeVisible()
})
