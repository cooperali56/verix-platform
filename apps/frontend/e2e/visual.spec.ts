import { resolve } from 'node:path'

import { expect } from '@playwright/test'

import { workbenchTest as test } from './fixtures'

for (const [locale, heading] of [
  ['zh-CN', '设置'],
  ['en-US', 'Settings'],
] as const) {
  for (const theme of ['light', 'dark']) {
    test(`settings at 1366×768 in ${locale}, ${theme}`, async ({
      page,
    }, testInfo) => {
      await page.addInitScript(
        ({ locale, theme }) => {
          localStorage.setItem('verix-language', locale)
          localStorage.setItem(
            'verix-theme',
            JSON.stringify({ state: { preference: theme } }),
          )
        },
        { locale, theme },
      )
      await page.goto('/settings')
      await expect(
        page.getByRole('heading', { level: 1, name: heading }),
      ).toBeVisible()
      await expect(page.locator('html')).toHaveAttribute('lang', locale)
      await expect(page.locator('html')).toHaveAttribute('data-theme', theme)
      await page.evaluate(async () => {
        await document.fonts.ready
      })

      const filename = `settings-${locale}-${theme}.png`
      if (process.env.VERIX_VISUAL_CANDIDATES === '1') {
        const candidate = resolve(
          testInfo.project.outputDir,
          '../candidates',
          process.platform,
          filename,
        )
        await page.screenshot({
          path: candidate,
          animations: 'disabled',
          caret: 'hide',
        })
        await testInfo.attach('Candidate for review', {
          path: candidate,
          contentType: 'image/png',
        })
      } else {
        await expect(page).toHaveScreenshot(filename)
      }
    })
  }
}
