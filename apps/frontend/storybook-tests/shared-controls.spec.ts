import { expect, test } from '@playwright/test'

function story(
  id: string,
  locale = 'en-US',
  theme = 'light',
  variant = 'playground',
) {
  return `/iframe.html?id=verix-components-${id}--${variant}&viewMode=story&globals=locale:${locale};theme:${theme}`
}

for (const theme of ['light', 'dark']) {
  test(`production Button controls and Toggle keyboard behavior in ${theme}`, async ({
    page,
  }) => {
    await page.goto(story('button', 'en-US', theme, 'outline-large'))
    await expect(page.locator('html')).toHaveAttribute('data-theme', theme)
    const button = page.getByRole('button', { name: 'Primary action' })
    await expect(button).toHaveAttribute('data-variant', 'outline')
    await expect(button).toHaveAttribute('data-size', 'lg')
    await button.focus()
    await expect(button).toBeFocused()

    await page.goto(story('toggle', 'en-US', theme))
    const toggle = page.getByRole('button', { name: 'Pin item' })
    await expect(toggle).toHaveAttribute('data-state', 'off')
    await toggle.press('Space')
    await expect(toggle).toHaveAttribute('data-state', 'on')
    await toggle.press('Space')
    await expect(toggle).toHaveAttribute('data-state', 'off')
  })
}

test('Tabs and Alert use the production components with localized content', async ({
  page,
}) => {
  await page.goto(story('tabs', 'zh-CN', 'light'))
  const overview = page.getByRole('tab', { name: '概览' })
  const details = page.getByRole('tab', { name: '详情' })
  await expect(overview).toHaveAttribute('aria-selected', 'true')
  await details.focus()
  await details.press('Enter')
  await expect(details).toHaveAttribute('aria-selected', 'true')
  await expect(page.getByRole('tabpanel')).toContainText('详情内容')

  await page.goto(story('alert', 'zh-CN', 'dark', 'destructive'))
  const alert = page.getByRole('alert')
  await expect(alert).toHaveAttribute('data-slot', 'alert')
  await expect(alert).toHaveClass(/text-destructive/)
  await expect(alert).toContainText('这是隔离的组件预览。')
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
})

test('Dialog opens with accessible title, closes with Escape, and restores focus', async ({
  page,
}) => {
  await page.goto(story('shared-assets', 'en-US', 'dark', 'dialog-controls'))
  const trigger = page.getByRole('button', { name: 'Open dialog' })
  await trigger.click()
  await expect(
    page.getByRole('dialog', { name: 'Confirm sample action' }),
  ).toBeVisible()
  await expect(
    page.getByText('This action updates the state of this example.'),
  ).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toBeHidden()
  await expect(trigger).toBeFocused()
})

test('production Command searches and exposes an empty result', async ({
  page,
}) => {
  await page.goto(story('shared-assets', 'en-US', 'light', 'command-search'))
  const input = page.getByRole('combobox')
  await input.fill('project')
  await expect(
    page.getByRole('option', { name: 'Project index' }),
  ).toBeVisible()
  await expect(page.getByRole('option', { name: 'Audit export' })).toHaveCount(
    0,
  )
  await input.fill('unmatched')
  await expect(page.getByText('No matching records')).toBeVisible()
})

test('DataTable renders its accessible empty state under Storybook args', async ({
  page,
}) => {
  const url = story('shared-assets', 'en-US', 'light', 'data-table-controls')
  await page.goto(url)
  await expect(page.getByRole('columnheader', { name: 'Name' })).toBeVisible()
  await expect(page.getByRole('cell', { name: 'Audit export' })).toBeVisible()
  await page.goto(`${url}&args=empty:true`)
  await expect(
    page.getByRole('cell', { name: 'No matching records' }),
  ).toBeVisible()
})
