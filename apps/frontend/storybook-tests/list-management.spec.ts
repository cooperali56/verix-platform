import AxeBuilder from '@axe-core/playwright'
import { expect, type Page, test } from '@playwright/test'

const storyId = 'verix-patterns-list-management'
const accessibilityTags = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']

function story(state: string, locale: string, theme: string) {
  return `/iframe.html?id=${storyId}--${state}&viewMode=story&globals=locale:${locale};theme:${theme}`
}

async function checkAccessibility(page: Page) {
  const result = await new AxeBuilder({ page })
    .withTags(accessibilityTags)
    .analyze()
  expect(result.violations).toEqual([])
}

for (const theme of ['light', 'dark']) {
  test(`edits an isolated list with keyboard and labeled controls in ${theme}`, async ({
    page,
  }) => {
    await page.goto(story('ready', 'en-US', theme))
    await expect(page.locator('html')).toHaveAttribute('data-theme', theme)
    await expect(
      page.getByRole('heading', { name: 'User management' }),
    ).toBeVisible()
    const search = page.getByRole('searchbox', { name: 'Search users' })
    const status = page.getByRole('combobox', { name: 'Account status' })
    await status.selectOption('disabled')
    await expect(page.getByText('Robin Chen')).toBeVisible()
    await expect(page.getByText('Casey Morgan')).toHaveCount(0)
    await status.selectOption('all')
    await search.fill('unknown')
    await expect(page.getByText('No records')).toBeVisible()
    await search.fill('casey')
    await checkAccessibility(page)

    const trigger = page.getByRole('button', { name: 'Edit user' })
    await trigger.press('Enter')
    const dialog = page.getByRole('dialog', { name: 'Edit user' })
    const input = dialog.getByRole('textbox', { name: 'Display name' })
    const close = dialog.getByRole('button', { name: 'Close' })
    await expect(input).toBeFocused()
    await expect(dialog).toHaveCSS('z-index', '50')
    await expect(page.locator('[data-slot="dialog-overlay"]')).toHaveCSS(
      'background-color',
      'rgba(0, 0, 0, 0.5)',
    )
    await page.keyboard.press('Shift+Tab')
    await expect(close).toBeFocused()
    await page.keyboard.press('Tab')
    await expect(input).toBeFocused()
    await checkAccessibility(page)

    await input.fill('')
    await input.press('Enter')
    await expect(input).toHaveAttribute('aria-invalid', 'true')
    await expect(input).toHaveAccessibleDescription(
      'Check your input and try again.',
    )
    await expect(input).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(dialog).toHaveCount(0)
    await expect(trigger).toBeFocused()

    await trigger.press('Enter')
    await input.fill('Casey Rivera')
    await input.press('Enter')
    await expect(dialog).toHaveCount(0)
    await expect(page.getByText('Casey Rivera')).toBeVisible()
    await expect(trigger).toBeFocused()
  })
}

test('renders bilingual states and stays within a narrow canvas', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 700 })
  for (const [state, phrase] of [
    ['loading', '正在加载预览'],
    ['empty', '暂无内容'],
    ['error', '出现错误'],
  ] as const) {
    await page.goto(story(state, 'zh-CN', 'light'))
    await expect(page.locator('html')).toHaveAttribute('lang', 'zh-CN')
    await expect(page.getByRole('heading', { name: '用户管理' })).toBeVisible()
    await expect(page.getByText(phrase)).toBeVisible()
    await checkAccessibility(page)
  }
  await page.goto(story('ready', 'zh-CN', 'dark'))
  const title = page.getByRole('heading', { name: '用户管理' })
  await expect(title).toBeVisible()
  await expect(page.getByRole('searchbox', { name: '搜索用户' })).toBeVisible()
  await expect(page.getByRole('combobox', { name: '账号状态' })).toBeVisible()
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth))
    .toBeLessThanOrEqual(390)
  await checkAccessibility(page)
})
