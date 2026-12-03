import { mkdir } from 'node:fs/promises'
import { join } from 'node:path'

import AxeBuilder from '@axe-core/playwright'
import { expect, type Page } from '@playwright/test'

import { workbenchTest as test } from './fixtures'

const viewports = [
  [1280, 800, 'zh-CN', 'light', 'compact', '/'],
  [1366, 768, 'en-US', 'dark', 'compact', '/components'],
  [1440, 900, 'zh-CN', 'dark', 'standard', '/settings'],
  [1536, 864, 'en-US', 'light', 'standard', '/'],
  [1920, 1080, 'zh-CN', 'light', 'comfortable', '/components'],
  [2560, 1440, 'en-US', 'dark', 'comfortable', '/settings'],
] as const

const routes = [
  ['/', '概览', 'Overview'],
  ['/components', '组件', 'Components'],
  ['/settings', '设置', 'Settings'],
] as const

async function expectLayout(page: Page) {
  const issues = await page.evaluate(async () => {
    await document.fonts.ready
    const problems: string[] = []
    const addOverflow = (element: Element) => {
      if (element.scrollWidth > element.clientWidth + 1) {
        problems.push(
          `${element.tagName}.${element.className} overflows horizontally`,
        )
      }
    }
    addOverflow(document.documentElement)
    for (const area of document.querySelectorAll(
      '.workspace-header, .rail-nav, .workspace-main, .page-card, .copilot-panel',
    )) {
      addOverflow(area)
    }
    for (const area of document.querySelectorAll(
      '.workspace-header, .rail-nav, .page-card, .toolbar-actions',
    )) {
      const bounds = area.getBoundingClientRect()
      for (const control of area.querySelectorAll('button, a')) {
        const rect = control.getBoundingClientRect()
        if (!rect.width || !rect.height) continue
        if (rect.left < bounds.left - 1 || rect.right > bounds.right + 1) {
          problems.push(
            `${control.getAttribute('aria-label') ?? control.textContent} is clipped`,
          )
        }
        if (rect.width < 24 || rect.height < 24) {
          problems.push(
            `${control.getAttribute('aria-label') ?? control.textContent} is smaller than 24 px`,
          )
        }
      }
    }
    const toolbar = Array.from(
      document.querySelectorAll('.toolbar-actions button'),
      (button) => button.getBoundingClientRect(),
    )
    if (
      toolbar.some(
        (rect, index) => index > 0 && rect.left < toolbar[index - 1]!.right - 1,
      )
    ) {
      problems.push('Toolbar controls overlap')
    }
    const shortcut = document
      .querySelector('.toolbar-shortcut')
      ?.getBoundingClientRect()
    const label = document
      .querySelector('.toolbar-search .toolbar-label')
      ?.getBoundingClientRect()
    if (shortcut?.width && label?.width && label.right > shortcut.left)
      problems.push('Search label overlaps shortcut')
    return problems
  })
  expect(issues).toEqual([])
}

async function screenshot(page: Page, filename: string) {
  const folder = process.env.VERIX_R1_SCREENSHOTS
  if (!folder) return
  await mkdir(folder, { recursive: true })
  await page.evaluate(() => document.fonts.ready.then(() => undefined))
  await page.screenshot({
    path: join(folder, filename),
    animations: 'disabled',
  })
}

test.describe('Responsive workbench', () => {
  test.describe.configure({ mode: 'parallel' })

  for (const [
    width,
    height,
    captureLocale,
    captureTheme,
    captureDensity,
    capturePath,
  ] of viewports) {
    test(`${width}×${height} across languages, themes and densities`, async ({
      page,
    }) => {
      test.setTimeout(75_000)
      await page.setViewportSize({ width, height })
      const errors: string[] = []
      page.on('pageerror', (error) => errors.push(error.message))

      for (const locale of ['zh-CN', 'en-US']) {
        for (const theme of ['light', 'dark']) {
          for (const density of ['compact', 'standard', 'comfortable']) {
            await test.step(`${locale} ${theme} ${density}`, async () => {
              const waitForHealth = () =>
                page.waitForResponse((response) =>
                  response.url().endsWith('/api/v1/system/health'),
                )
              // Let the initial overview request finish before replacing its document.
              await Promise.all([waitForHealth(), page.goto('/')])
              await page.evaluate(
                ({ locale, theme, density }) => {
                  localStorage.setItem('verix-language', locale)
                  localStorage.setItem(
                    'verix-theme',
                    JSON.stringify({ state: { preference: theme } }),
                  )
                  localStorage.setItem(
                    'verix-density',
                    JSON.stringify({ state: { density } }),
                  )
                },
                { locale, theme, density },
              )
              await Promise.all([waitForHealth(), page.reload()])
              const root = page.locator('html')
              await expect(root).toHaveAttribute('lang', locale)
              await expect(root).toHaveAttribute('data-theme', theme)
              await expect(root).toHaveAttribute('data-density', density)
              for (const [path, zh, en] of routes) {
                if (path === '/') {
                  await page
                    .getByRole('navigation', {
                      name: locale === 'zh-CN' ? '悬浮命令栏' : 'Command dock',
                    })
                    .getByRole('link', {
                      name: locale === 'zh-CN' ? '工作台' : 'Workbench',
                      exact: true,
                    })
                    .click()
                } else {
                  await page.goto(path)
                }
                await expect(
                  page.getByRole('heading', {
                    level: 1,
                    name: locale === 'zh-CN' ? zh : en,
                  }),
                ).toBeVisible()
                await expectLayout(page)
                if (
                  locale === captureLocale &&
                  theme === captureTheme &&
                  density === captureDensity &&
                  path === capturePath
                ) {
                  await screenshot(
                    page,
                    `${width}x${height}-${locale}-${theme}-${density}.png`,
                  )
                }
              }
            })
          }
        }
      }
      expect(errors).toEqual([])
    })
  }
})

test('defaults to Chinese and automatically compresses a laptop workbench', async ({
  page,
}) => {
  await page.route('**/api/v1/system/defaults', (route) =>
    route.fulfill({
      json: {
        version: 1,
        platform_name: 'VERIX',
        default_theme: 'system',
        default_locale: 'zh-CN',
        default_density: 'auto',
      },
    }),
  )
  await page.setViewportSize({ width: 1366, height: 768 })
  await page.goto('/')
  const root = page.locator('html')
  const header = page.locator('.workspace-header')
  await expect(root).toHaveAttribute('lang', 'zh-CN')
  await expect(page).toHaveTitle('VERIX 工作台')
  await expect(root).toHaveAttribute('data-density', 'auto')
  const shortHeader = (await header.boundingBox())!.height
  const main = (await page.getByRole('main').boundingBox())!
  expect(main.width).toBeGreaterThan(800)
  await page.setViewportSize({ width: 1920, height: 1080 })
  await expect
    .poll(async () => (await header.boundingBox())!.height)
    .toBeGreaterThan(shortHeader)
})

test('switches language, translates commands, and restores language and density on reload', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1366, height: 768 })
  await page.goto('/')
  await expect(
    page.getByRole('heading', { level: 1, name: '概览' }),
  ).toBeVisible()
  await page.getByRole('button', { name: '搜索命令' }).focus()
  await page.keyboard.press('ControlOrMeta+k')
  const palette = page.getByRole('dialog', { name: '命令面板' })
  await palette.getByRole('combobox').fill('设置')
  await expect(palette.getByRole('option', { name: '设置' })).toBeVisible()
  await palette.getByRole('combobox').press('Enter')
  await expect(page).toHaveURL(/\/settings$/)

  await page.getByRole('radio', { name: '舒适' }).click()
  await page.getByRole('button', { name: '语言' }).press('Enter')
  await page.getByRole('menuitemradio', { name: 'English' }).press('Enter')
  await expect(page).toHaveTitle('VERIX Workbench')
  await expect(
    page.getByRole('heading', { name: 'Settings', exact: true }),
  ).toBeVisible()
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('lang', 'en-US')
  await expect(page.locator('html')).toHaveAttribute(
    'data-density',
    'comfortable',
  )
  await expect(page.getByRole('radio', { name: 'Comfortable' })).toBeChecked()
  await expect(
    page
      .getByRole('navigation', { name: 'Breadcrumb' })
      .locator('[aria-current="page"]'),
  ).toHaveText('Settings')
  await page.getByRole('radio', { name: '简体中文' }).click()
  await expect(
    page.getByRole('heading', { name: '设置', exact: true }),
  ).toBeVisible()
  await expect(
    page
      .getByRole('navigation', { name: '面包屑导航' })
      .locator('[aria-current="page"]'),
  ).toHaveText('设置')
  await page.getByRole('button', { name: '搜索命令' }).click()
  await palette.getByRole('combobox').fill('组件')
  await palette.getByRole('option', { name: '组件', exact: true }).click()
  const table = page.getByRole('table', { name: '本地化格式' })
  await expect(table.getByText('2026年1月15日')).toBeVisible()
  await expect(table.getByText('1,234.50')).toBeVisible()
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze()
  expect(
    violations.map(({ id, nodes }) => ({
      id,
      targets: nodes.map(({ target }) => target),
    })),
  ).toEqual([])
})

test('keeps the narrow toolbar reachable and opens Copilot as a dialog', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 640 })
  await page.goto('/settings')
  await expect(
    page.getByRole('heading', { level: 1, name: '设置' }),
  ).toBeVisible()
  await expectLayout(page)
  const copilot = page.getByRole('button', { name: 'Copilot', exact: true })
  await copilot.click()
  await expect(page.getByRole('dialog', { name: 'AI Copilot' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(copilot).toBeFocused()
})
