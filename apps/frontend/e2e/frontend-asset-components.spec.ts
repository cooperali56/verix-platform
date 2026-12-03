import { expect } from '@playwright/test'

import { test } from './fixtures'

test('asset directory exposes production dialog and data table controls', async ({
  page,
}) => {
  const user = {
    id: 'component-fixture',
    username: 'component-fixture',
    is_admin: false,
    permissions: ['frontend_asset:read'],
  }
  await page.addInitScript(() =>
    localStorage.setItem('verix-language', 'en-US'),
  )
  await page.route('**/api/v1/identity/refresh', (route) =>
    route.fulfill({
      json: { access_token: 'component-fixture', expires_in: 300, user },
    }),
  )
  await page.route('**/api/v1/identity/me', (route) =>
    route.fulfill({ json: user }),
  )

  await page.goto('/frontend-assets?section=components')
  const assets = page.getByTestId('frontend-assets-page')
  await assets.getByRole('button', { name: /component.shared.dialog/ }).click()
  await assets
    .getByRole('checkbox', { name: 'Show corner close button' })
    .uncheck()
  const trigger = assets.getByRole('button', { name: 'Open dialog' })
  await trigger.click()
  const dialog = page.getByRole('dialog', { name: 'Confirm sample action' })
  await expect(dialog).toBeVisible()
  await expect(
    dialog.getByRole('button', { name: 'Close', exact: true }),
  ).toHaveCount(1)
  await page.keyboard.press('Escape')
  await expect(dialog).toBeHidden()
  await expect(trigger).toBeFocused()

  await assets
    .getByRole('button', { name: /component.shared.data-table/ })
    .click()
  await expect(page).toHaveURL(/asset=component.shared.data-table/)
  await page.reload()
  await expect(
    assets.getByRole('cell', { name: 'Project index' }),
  ).toBeVisible()
  await assets
    .getByRole('searchbox', { name: 'Filter records' })
    .fill('unknown value')
  await expect(
    assets.getByRole('cell', { name: 'No matching records' }),
  ).toBeVisible()
})
