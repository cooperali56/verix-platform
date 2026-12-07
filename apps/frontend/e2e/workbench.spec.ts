import { mkdir } from 'node:fs/promises'
import { join } from 'node:path'

import AxeBuilder from '@axe-core/playwright'
import { expect, type Page } from '@playwright/test'

import { workbenchTest as test } from './fixtures'

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    if (!localStorage.getItem('verix-language')) {
      localStorage.setItem('verix-language', 'en-US')
    }
  })
})

const heading = (page: Page, name: string) =>
  page.getByRole('heading', { name, level: 1 })
const search = (page: Page) =>
  page.getByRole('button', { name: 'Search commands' })

async function openPage(page: Page, name: string) {
  await search(page).click()
  const palette = page.getByRole('dialog', { name: 'Command palette' })
  await palette.getByRole('combobox').fill(name)
  await palette.getByRole('option', { name, exact: true }).click()
}

async function selectTheme(page: Page, theme: 'Light' | 'Dark' | 'System') {
  await page.getByRole('button', { name: 'My account', exact: true }).click()
  await page
    .getByRole('menuitem', { name: 'Theme', exact: true })
    .press('ArrowRight')
  await page.getByRole('menuitemradio', { name: theme }).click()
}

async function checkAccessibility(page: Page) {
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze()
  expect(
    violations.map(({ id, nodes }) => ({
      id,
      targets: nodes.map(({ target }) => target),
    })),
  ).toEqual([])
}

async function saveScreenshot(page: Page, filename: string) {
  const directory = process.env.VERIX_SCREENSHOTS
  if (!directory) return

  await mkdir(directory, { recursive: true })
  await page.evaluate(async () => {
    await document.fonts.ready
  })
  await page.screenshot({
    path: join(directory, filename),
    animations: 'disabled',
  })
}

test('opens and filters command palette from the keyboard, restores focus and navigates', async ({
  page,
}) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.goto('/')
  await expect(heading(page, 'Workbench')).toBeVisible()
  const primary = page.getByRole('navigation', { name: 'Workspace' })
  await expect(
    primary.getByRole('link', { name: 'Workbench' }),
  ).toHaveAttribute('aria-current', 'page')
  await expect(
    primary.getByRole('link', { name: 'Frontend assets' }),
  ).toHaveCount(0)
  await expect(
    page.getByRole('banner').getByRole('button', { name: 'Copilot' }),
  ).toBeVisible()
  const health = page.getByRole('region', { name: 'System health' })
  await expect(health.getByText('3 / 3 services healthy')).toBeVisible()
  await expect(page).toHaveTitle(/VERIX/)
  await page.keyboard.press('Tab')
  await expect(
    page.getByRole('link', { name: 'Skip to main content' }),
  ).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('main')).toBeFocused()

  await page.keyboard.press('ControlOrMeta+k')
  const palette = page.getByRole('dialog', { name: 'Command palette' })
  const query = palette.getByRole('combobox')
  await expect(query).toBeFocused()
  await query.fill('no matching command')
  await expect(palette.getByText('No matching commands.')).toBeVisible()
  await query.press('Escape')
  await expect(palette).toBeHidden()
  await expect(search(page)).toBeFocused()

  await search(page).press('Enter')
  await query.fill('Interface preferences')
  await expect(
    palette.getByRole('option', { name: 'Interface preferences' }),
  ).toBeVisible()
  await query.press('Enter')
  await expect(page).toHaveURL(/\/account\/preferences$/)
  await expect(heading(page, 'Interface preferences')).toBeVisible()

  await openPage(page, 'Components')
  await expect(page).toHaveURL(/\/components$/)
  await expect(heading(page, 'Components')).toBeVisible()
  expect(errors).toEqual([])
})

test('restores the current route, collapsed rail, Copilot visibility and resized divider', async ({
  page,
}) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Collapse sidebar' }).click()
  await expect(
    page.getByRole('button', { name: 'Expand sidebar' }),
  ).toBeVisible()
  await page.getByRole('button', { name: 'Expand sidebar' }).click()
  await expect(
    page.getByRole('button', { name: 'Collapse sidebar' }),
  ).toBeVisible()
  await openPage(page, 'Interface preferences')
  await expect(heading(page, 'Interface preferences')).toBeVisible()
  // Start the resize with the saved rail width already applied on mount.
  await page.reload()
  await expect(heading(page, 'Interface preferences')).toBeVisible()

  const divider = page.getByRole('separator', { name: 'Resize Copilot panel' })
  const before = await divider.getAttribute('aria-valuenow')
  expect(before).not.toBeNull()
  await divider.press('ArrowLeft')
  await expect(divider).not.toHaveAttribute('aria-valuenow', before ?? '')
  const resized = await divider.getAttribute('aria-valuenow')

  await page.reload()
  await expect(heading(page, 'Interface preferences')).toBeVisible()
  await expect(divider).toHaveAttribute('aria-valuenow', resized ?? '')
  await expect(
    page.getByRole('button', { name: 'Collapse sidebar' }),
  ).toBeVisible()
  await expect(page).toHaveURL(/\/account\/preferences$/)
  await expect(
    page.getByRole('navigation', { name: 'Open workspace tabs' }),
  ).toHaveCount(0)

  const copilot = page.getByRole('button', { name: 'Copilot', exact: true })
  await page.getByRole('button', { name: 'Close Copilot' }).click()
  await expect(copilot).toBeFocused()
  await expect(copilot).toHaveAttribute('aria-expanded', 'false')
  await page.reload()
  await expect(copilot).toHaveAttribute('aria-expanded', 'false')
  await expect(divider).toBeHidden()
  await copilot.click()
  await expect(page.getByText('Copilot is not connected')).toBeVisible()

  await page
    .getByRole('navigation', { name: 'Workspace' })
    .getByRole('link', { name: 'Workbench' })
    .click()
  await expect(heading(page, 'Workbench')).toBeVisible()
  await page.goBack()
  await expect(heading(page, 'Interface preferences')).toBeVisible()
})

test('switches, persists, and follows the system theme and captures the desktop views', async ({
  page,
}) => {
  await page.route('**/api/v1/system/defaults', (route) =>
    route.fulfill({
      json: {
        version: 1,
        platform_name: 'VERIX',
        default_theme: 'dark',
        default_locale: 'en-US',
        default_density: 'standard',
      },
    }),
  )
  await page.goto('/')
  const root = page.locator('html')
  const title = heading(page, 'Workbench')
  await expect(root).toHaveAttribute('data-theme', 'dark')
  await expect(title).toHaveCSS('color', 'rgb(238, 238, 236)')
  await selectTheme(page, 'Light')
  await expect(root).toHaveAttribute('data-theme', 'light')
  // WebKit can update data-theme before recalculating inherited text color.
  await expect(title).toHaveCSS('color', 'rgb(23, 23, 23)')
  await expect(page.locator('body')).toHaveCSS(
    'background-color',
    'rgb(237, 238, 239)',
  )
  await saveScreenshot(page, 'light.png')
  await checkAccessibility(page)

  await selectTheme(page, 'Dark')
  await page.reload()
  await expect(heading(page, 'Workbench')).toBeVisible()
  await expect(root).toHaveAttribute('data-theme', 'dark')
  await expect(heading(page, 'Workbench')).toHaveCSS(
    'color',
    'rgb(238, 238, 236)',
  )
  await saveScreenshot(page, 'dark.png')
  await checkAccessibility(page)

  await openPage(page, 'Components')
  await expect(heading(page, 'Components')).toBeVisible()
  await saveScreenshot(page, 'components-dark.png')
  await checkAccessibility(page)

  await openPage(page, 'Interface preferences')
  await page.getByRole('radio', { name: 'System', exact: true }).click()
  await page.reload()
  await expect(root).toHaveAttribute('data-theme', 'light')
  await expect(
    page.getByRole('radio', { name: 'System', exact: true }),
  ).toBeChecked()
  await page.emulateMedia({ colorScheme: 'dark' })
  await expect(root).toHaveAttribute('data-theme', 'dark')
  await page.emulateMedia({ colorScheme: 'light' })
  await expect(root).toHaveAttribute('data-theme', 'light')
})

test('renders the feedback, toast, and not-found states', async ({ page }) => {
  await page.goto('/components')
  await expect(page.getByText('No items to show')).toBeVisible()
  await page.getByRole('button', { name: 'Primary action' }).click()
  await expect(
    page.getByRole('status').filter({ hasText: 'Loading preview…' }),
  ).toBeVisible()
  await page.getByRole('radio', { name: 'Error', exact: true }).click()
  await expect(
    page.getByRole('alert').filter({ hasText: 'Preview unavailable' }),
  ).toBeVisible()
  await page.getByRole('button', { name: 'Outline action' }).click()
  await expect(page.getByText('No items to show')).toBeVisible()
  await page.getByRole('button', { name: 'Show toast' }).click()
  await expect(page.getByText('Component feedback ready')).toBeVisible()

  await page.goto('/missing-workbench-page')
  await expect(
    page.getByRole('link', { name: 'Return to overview' }),
  ).toBeVisible()
  await page.getByRole('link', { name: 'Return to overview' }).click()
  await expect(heading(page, 'Workbench')).toBeVisible()
})

for (const [width, height] of [
  [1280, 800],
  [1440, 900],
  [1920, 1080],
  [390, 844],
] as const) {
  test(`keeps the workspace within ${width}×${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    for (const [path, name] of [
      ['/', 'Workbench'],
      ['/components', 'Components'],
      ['/settings', 'Interface preferences'],
    ] as const) {
      await page.goto(path)
      await expect(heading(page, name)).toBeVisible()
      const withinViewport = await page.evaluate(() => {
        const root = document.documentElement
        const main = document.querySelector('main')
        return (
          main !== null &&
          root.scrollWidth <= root.clientWidth &&
          main.scrollWidth <= main.clientWidth
        )
      })
      expect(withinViewport).toBe(true)
    }
    if (width === 390) {
      await page.getByRole('button', { name: 'Copilot', exact: true }).click()
      const panel = page.getByRole('dialog', { name: 'AI Copilot' })
      await expect(panel.getByText('Copilot is not connected')).toBeVisible()
      await page.keyboard.press('Escape')
      await expect(panel).toBeHidden()
      await expect(
        page.getByRole('button', { name: 'Copilot', exact: true }),
      ).toBeFocused()
      await checkAccessibility(page)
    }
  })
}

test('opens accessible projects from Home and resumes recently visited pages', async ({
  page,
}) => {
  const project = {
    id: '3bf3e886-ab7a-42c1-8ff1-459acc55b18a',
    business_number: 'PRJ-000001',
    name: 'ORBIT QA',
    description: null,
    created_at: '2026-12-04T00:00:00Z',
  }
  const user = {
    id: 'orbit-recent-fixture',
    username: 'orbit',
    is_admin: false,
    permissions: ['project:read', 'system:read'],
  }
  await page.route('**/api/v1/identity/refresh', (route) =>
    route.fulfill({
      json: { user, access_token: 'orbit-fixture', expires_in: 300 },
    }),
  )
  await page.route('**/api/v1/identity/me', (route) =>
    route.fulfill({ json: user }),
  )
  await page.route('**/api/v1/projects', (route) =>
    route.fulfill({ json: [project] }),
  )
  await page.route('**/api/v1/projects/' + project.id, (route) =>
    route.fulfill({ json: project }),
  )

  await page.goto('/')
  await page
    .getByRole('combobox', { name: 'Project space' })
    .selectOption(project.id)
  await expect(page).toHaveURL(new RegExp('/projects/' + project.id + '/?$'))
  await expect(page.getByRole('heading', { name: project.name })).toBeVisible()

  await page.goto('/platform/monitoring')
  const platformMenu = page.getByRole('button', {
    name: 'Platform administration',
    exact: true,
  })
  await expect(platformMenu).toHaveText('')
  await platformMenu.click()
  const nav = page.getByRole('navigation', { name: 'Workspace', exact: true })
  await expect(
    nav.getByRole('link', { name: 'System monitoring' }),
  ).toHaveAttribute('aria-current', 'page')
  await expect(
    nav.getByRole('link', { name: 'Execution records' }),
  ).toHaveCount(0)
  await expect(nav.getByText('System settings', { exact: true })).toBeVisible()
  await expect(page.getByRole('main').getByRole('navigation')).toHaveCount(0)

  await page.setViewportSize({ width: 390, height: 844 })
  const mobileMenu = page.getByRole('button', {
    name: 'Workspace',
    exact: true,
  })
  await mobileMenu.click()
  const drawer = page.getByRole('dialog', { name: 'Workspace' })
  await expect(
    drawer.getByRole('link', { name: 'System monitoring' }),
  ).toBeVisible()
  await drawer.getByRole('link', { name: 'Workbench' }).click()
  await expect(page).toHaveURL(/\/$/)
  await expect(drawer).toBeHidden()
  await expect(mobileMenu).toBeFocused()

  await page.goto('/')
  const recent = page.getByRole('region', {
    name: 'Pick up where you left off',
  })
  await expect(
    recent.getByRole('link', { name: /System monitoring/ }),
  ).toBeVisible()
  await expect(
    recent.getByRole('link', { name: new RegExp(project.name) }),
  ).toBeVisible()
  user.permissions = ['system:read']
  await page.reload()
  await expect(
    recent.getByRole('link', { name: /System monitoring/ }),
  ).toBeVisible()
  await expect(
    recent.getByRole('link', { name: new RegExp(project.name) }),
  ).toHaveCount(0)
})
