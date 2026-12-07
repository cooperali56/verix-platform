import { randomUUID } from 'node:crypto'

import { expect, type Page } from '@playwright/test'

import { test } from './fixtures'

test.use({ trace: 'off', screenshot: 'off' })

const overview = (page: Page, name: string) =>
  page.getByRole('heading', { name, level: 1, exact: true })
const navigation = (page: Page) =>
  page.getByRole('navigation', { name: 'Workspace', exact: true })
const picker = (page: Page) =>
  page.getByRole('combobox', { name: 'Switch project' })

async function authenticate(page: Page, origin: string, username: string) {
  const password = process.env.VERIX_E2E_PASSWORD
  if (!password) throw new Error('Run through the repository integration entry')
  const response = await page.request.post('/api/v1/identity/login', {
    headers: { Origin: origin, 'X-Verix-CSRF': '1' },
    data: { username, password },
  })
  expect(response.status()).toBe(200)
  const body = (await response.json()) as { access_token: string }
  return { Authorization: 'Bearer ' + body.access_token }
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() =>
    localStorage.setItem('verix-language', 'en-US'),
  )
})

test('routes grouped platform navigation and preserves tab activation across deep links', async ({
  page,
  browserName,
  baseURL,
}) => {
  test.skip(!process.env.VERIX_E2E_URL, 'Requires integration stack')
  if (!baseURL) throw new Error('Missing integration base URL')
  await authenticate(page, baseURL, `project-navigation-${browserName}`)
  await page.goto('/')
  await expect(overview(page, 'Workbench')).toBeVisible()
  const sidebar = navigation(page)
  const platform = sidebar.getByRole('button', {
    name: 'Platform administration',
    exact: true,
  })
  await expect(platform).toHaveCount(1)
  if ((await platform.getAttribute('aria-expanded')) === 'false')
    await platform.click()
  const roles = sidebar.getByRole('link', { name: 'Role management' })
  const matrix = sidebar.getByRole('link', { name: 'Permission matrix' })
  await roles.click()
  await expect(page).toHaveURL(/\/identity\/roles$/)
  await expect(roles).toHaveAttribute('aria-current', 'page')
  await matrix.press('Enter')
  await expect(page).toHaveURL(/\/identity\/permissions$/)
  await page.reload()
  await expect(matrix).toHaveAttribute('aria-current', 'page')
  await expect(page.locator('#permission-matrix')).toBeInViewport()

  const monitoring = sidebar.getByRole('link', { name: 'System monitoring' })
  const tasks = sidebar.getByRole('link', { name: 'Execution records' })
  const maintenance = sidebar.getByRole('link', { name: 'Schedules' })
  await monitoring.click()
  await expect(page.locator('#system-health')).toBeVisible()
  await tasks.click()
  await expect(page).toHaveURL(/\/platform\/tasks$/)
  await expect(tasks).toHaveAttribute('aria-current', 'page')
  await maintenance.click()
  await expect(page).toHaveURL(/\/platform\/tasks\?view=schedules$/)
  await expect(maintenance).toHaveAttribute('aria-current', 'page')
  await expect(
    page.getByRole('region', { name: 'Schedules' }).getByRole('table'),
  ).toBeVisible()
  await page.reload()
  await expect(maintenance).toHaveAttribute('aria-current', 'page')
  await page.goBack()
  await expect(tasks).toHaveAttribute('aria-current', 'page')

  await page.goto('/#system-health')
  await expect(page.locator('#system-health')).toBeInViewport()
  await page.getByRole('button', { name: 'My account', exact: true }).click()
  await page.getByRole('menuitem', { name: 'My account' }).click()
  await expect(page).toHaveURL(/\/account\/profile$/)
})

test('creates, switches and deep-links real projects and clears scope after sign-out', async ({
  page,
  browserName,
  baseURL,
}) => {
  test.skip(!process.env.VERIX_E2E_URL, 'Requires integration stack')
  if (!baseURL) throw new Error('Missing integration base URL')
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.name))
  const headers = await authenticate(
    page,
    baseURL,
    `project-owner-${browserName}`,
  )
  const suffix = randomUUID().slice(0, 8)
  const first = `Alpha ${suffix}`
  const second = `Beta ${suffix}`
  const fixture = await page.request.post('/api/v1/projects', {
    headers,
    data: { name: second, description: 'Second project' },
  })
  expect(fixture.status()).toBe(201)
  const secondId = ((await fixture.json()) as { id: string }).id
  await page.goto('/projects')
  await expect(overview(page, 'Projects')).toBeVisible()
  await expect(picker(page)).toBeHidden()
  await page.getByRole('button', { name: 'New project' }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel('Project name', { exact: true }).fill(first)
  await dialog.getByLabel('Description', { exact: true }).fill('First project')
  await dialog.getByRole('button', { name: 'Create project' }).click()
  await expect(overview(page, first)).toBeVisible()
  const firstURL = page.url()
  expect(firstURL).toMatch(/\/projects\/[a-f0-9-]+\/?$/)
  const projectOverview = navigation(page).getByRole('link', {
    name: 'Project overview',
  })
  await expect(projectOverview).toHaveCount(1)
  await expect(projectOverview).toHaveAttribute('aria-current', 'page')

  await picker(page).selectOption(secondId)
  await expect(overview(page, second)).toBeVisible()
  await expect(page).toHaveURL(new RegExp(`/projects/${secondId}/?$`))
  await expect(overview(page, first)).toHaveCount(0)
  await page.goto(firstURL)
  await expect(overview(page, first)).toBeVisible()
  await page.reload()
  await expect(overview(page, first)).toBeVisible()

  // Hold B's detail request until after leaving its scope and reopening A.
  let releaseDetails!: () => void
  const delayDetails = new Promise<void>((resolve) => {
    releaseDetails = resolve
  })
  let requestStarted!: () => void
  const detailStarted = new Promise<void>((resolve) => {
    requestStarted = resolve
  })
  let requestCompleted!: () => void
  const detailCompleted = new Promise<void>((resolve) => {
    requestCompleted = resolve
  })
  await page.route(
    `**/api/v1/projects/${secondId}`,
    async (route) => {
      requestStarted()
      await delayDetails
      try {
        await route.continue()
      } finally {
        requestCompleted()
      }
    },
    { times: 1 },
  )
  try {
    await picker(page).selectOption(secondId)
    await detailStarted
    await expect(overview(page, first)).toHaveCount(0)
    await page
      .getByRole('main')
      .getByRole('link', { name: 'Back to projects', exact: true })
      .click()
    await expect(overview(page, 'Projects')).toBeVisible()
    await page.getByRole('main').getByRole('link', { name: first }).click()
    await expect(overview(page, first)).toBeVisible()
  } finally {
    releaseDetails()
  }
  await detailCompleted
  await expect(overview(page, first)).toBeVisible()
  await expect(overview(page, second)).toHaveCount(0)

  await page
    .getByRole('main')
    .getByRole('link', { name: 'Back to projects', exact: true })
    .click()
  await expect(overview(page, 'Projects')).toBeVisible()
  await expect(projectOverview).toHaveCount(0)
  await page.goto(firstURL)
  await expect(overview(page, first)).toBeVisible()
  await page.getByRole('button', { name: 'My account', exact: true }).click()
  await page.getByRole('menuitem', { name: 'Sign out' }).click()
  await expect(overview(page, 'Sign in')).toBeVisible()
  await authenticate(page, baseURL, `project-viewer-${browserName}`)
  await page.goto(firstURL)
  await expect(overview(page, 'Access denied')).toBeVisible()
  await expect(overview(page, first)).toHaveCount(0)
  await expect(
    navigation(page).getByRole('link', { name: 'Identity & access' }),
  ).toHaveCount(0)
  expect(errors).toEqual([])
})
