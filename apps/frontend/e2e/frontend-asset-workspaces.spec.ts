import { expect } from '@playwright/test'

import { test } from './fixtures'

test.beforeEach(async ({ page }) => {
  const user = {
    id: 'workspace-fixture',
    username: 'workspace-fixture',
    is_admin: false,
    permissions: ['frontend_asset:read'],
  }
  await page.addInitScript(() =>
    localStorage.setItem('verix-language', 'en-US'),
  )
  await page.route('**/api/v1/identity/refresh', (route) =>
    route.fulfill({
      json: { access_token: 'workspace-fixture', expires_in: 300, user },
    }),
  )
  await page.route('**/api/v1/identity/me', (route) =>
    route.fulfill({ json: user }),
  )
})

test('resizes a production workspace with the keyboard and adapts it to the preview width', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1920, height: 1000 })
  await page.goto('/frontend-assets?section=layouts')
  const portal = page.getByTestId('frontend-assets-page')
  await expect(
    portal.getByRole('heading', { name: 'Data explorer', exact: true }),
  ).toBeVisible()
  await expect(
    portal.getByRole('heading', { name: 'Overview dashboard', exact: true }),
  ).toBeVisible()
  const master = portal.getByRole('region', {
    name: 'Master–detail',
    exact: true,
  })
  await master.getByRole('button', { name: 'Open playground' }).click()
  const divider = portal.getByRole('separator', { name: /Resize panel/ })
  await expect(divider).toHaveAttribute('aria-orientation', 'vertical')
  const startingSize = await divider.getAttribute('aria-valuenow')
  await divider.press('ArrowRight')
  await expect(divider).not.toHaveAttribute('aria-valuenow', startingSize ?? '')
  await portal.getByRole('button', { name: 'Record 2', exact: true }).click()
  await expect(
    portal.getByRole('heading', { name: 'Details 2', exact: true }),
  ).toBeVisible()
  await portal.getByLabel('Simulate narrow container').check()
  await expect(divider).toHaveAttribute('aria-orientation', 'horizontal')
  await expect(
    portal.getByRole('heading', { name: 'Details 2', exact: true }),
  ).toBeVisible()
})

test('operates a template gallery scene and keeps its simulated messages local', async ({
  page,
}) => {
  const requests: string[] = []
  page.on('request', (request) => {
    const url = new URL(request.url())
    if (
      url.pathname.startsWith('/api/') &&
      !url.pathname.endsWith('/refresh') &&
      request.method() !== 'GET'
    )
      requests.push(url.pathname)
  })

  await page.goto('/frontend-assets?section=pages')
  const portal = page.getByTestId('frontend-assets-page')
  const scene = portal.getByRole('region', {
    name: 'AI conversation workspace',
    exact: true,
  })
  await scene.getByRole('button', { name: 'Open playground' }).click()
  await portal.getByRole('button', { name: 'Use sample prompt' }).click()
  await portal.getByRole('button', { name: 'Send', exact: true }).click()
  await expect(portal.getByRole('status')).toContainText(
    'Sample response ended',
  )
  await expect(portal.getByText(/retained run trace/)).toBeVisible()
  await portal.getByRole('button', { name: 'Reset example' }).click()
  await expect(portal.getByText(/retained run trace/)).toHaveCount(0)
  await page.goto(
    '/frontend-assets?section=pages&asset=page.template.conversation',
  )
  await expect(
    portal.getByRole('button', { name: 'Playground', exact: true }),
  ).toHaveAttribute('aria-pressed', 'true')
  await expect(
    portal.getByRole('button', {
      name: 'AI conversation workspace',
      exact: true,
    }),
  ).toHaveAttribute('aria-pressed', 'true')
  await expect(
    portal.getByRole('button', { name: 'Use sample prompt' }),
  ).toBeVisible()
  expect(requests).toEqual([])
})
