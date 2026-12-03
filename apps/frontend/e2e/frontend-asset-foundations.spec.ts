import { expect } from '@playwright/test'
import { test } from './fixtures'

test.beforeEach(async ({ page }) => {
  const user = {
    id: 'foundations-fixture',
    username: 'foundations-fixture',
    is_admin: false,
    permissions: ['frontend_asset:read'],
  }
  await page.addInitScript(() => {
    localStorage.setItem('verix-language', 'en-US')
    localStorage.setItem(
      'verix-theme',
      JSON.stringify({ state: { preference: 'dark' } }),
    )
  })
  await page.route('**/api/v1/identity/refresh', (route) =>
    route.fulfill({
      json: { access_token: 'foundations-fixture', expires_in: 300, user },
    }),
  )
  await page.route('**/api/v1/identity/me', (route) =>
    route.fulfill({ json: user }),
  )
})

test('design preview changes its own token values and demonstrates focus', async ({
  page,
  browserName,
}, testInfo) => {
  await page.goto('/frontend-assets?section=design')
  const heading = page.getByRole('heading', { name: 'Quality engineering' })
  const overlay = page.getByText('Overlay', { exact: true })
  await expect(heading).toHaveCSS('color', 'rgb(238, 238, 236)')
  await expect(overlay).toHaveCSS('background-color', 'rgb(28, 28, 28)')
  if (browserName === 'chromium') {
    await page.screenshot({
      path: testInfo.outputPath('design-dark.png'),
      animations: 'disabled',
    })
  }
  const themes = page.getByRole('group', { name: 'Preview theme' })
  await themes.getByRole('button', { name: 'Light' }).click()
  await expect(heading).toHaveCSS('color', 'rgb(23, 23, 23)')
  await expect(overlay).toHaveCSS('background-color', 'rgb(255, 255, 255)')
  if (browserName === 'chromium') {
    await page.screenshot({
      path: testInfo.outputPath('design-light.png'),
      animations: 'disabled',
    })
  }
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  await page.getByRole('button', { name: 'Try keyboard focus' }).click()
  await expect(
    page.getByRole('textbox', { name: 'Try keyboard focus' }),
  ).toBeFocused()
})

test('button samples update the playground and reset restores operability', async ({
  page,
}) => {
  await page.goto(
    '/frontend-assets?section=components&asset=component.shared.button',
  )
  const assets = page.getByTestId('frontend-assets-page')
  const button = assets.locator('[data-slot=button][aria-busy=true]')
  await assets.getByRole('button', { name: 'outline', exact: true }).click()
  await assets.getByRole('button', { name: 'icon-lg', exact: true }).click()
  await assets.getByRole('checkbox', { name: 'Simulate loading' }).check()
  await expect(button).toBeDisabled()
  await expect(button).toHaveAttribute('data-variant', 'outline')
  await expect(button).toHaveAttribute('data-size', 'icon-lg')
  await assets.getByRole('button', { name: 'Reset props' }).click()
  await expect(
    assets.getByRole('checkbox', { name: 'Simulate loading' }),
  ).not.toBeChecked()
  await expect(button).toHaveCount(0)
})

test('form controls associate labels, descriptions and validation errors', async ({
  page,
}) => {
  await page.goto(
    '/frontend-assets?section=components&asset=component.shared.form-field',
  )
  const assets = page.getByTestId('frontend-assets-page')
  const name = assets.getByRole('textbox', { name: 'Run name' })
  await expect(name).toHaveAccessibleDescription(
    'Use this name to find the run in your workspace.',
  )
  await name.fill('Checkout regression')
  await expect(name).toHaveValue('Checkout regression')
  await assets
    .getByRole('checkbox', { name: 'Simulate validation error' })
    .check()
  await expect(name).toHaveAttribute('aria-invalid', 'true')
  await expect(name).toHaveAccessibleDescription(/Enter a run name/)
})
