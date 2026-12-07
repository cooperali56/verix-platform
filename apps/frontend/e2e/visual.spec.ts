import { resolve } from 'node:path'

import { expect } from '@playwright/test'

import { workbenchTest as test } from './fixtures'

for (const [locale, heading] of [
  ['zh-CN', '界面偏好'],
  ['en-US', 'Interface preferences'],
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

for (const theme of ['light', 'dark'] as const) {
  for (const [section, heading] of [
    ['components', '组件库'],
    ['layouts', '布局系统'],
  ] as const) {
    test(`frontend assets ${section} in ${theme}`, async ({
      page,
    }, testInfo) => {
      await page.unroute('**/api/v1/identity/refresh')
      await page.unroute('**/api/v1/identity/me')
      const user = {
        id: 'visual-fixture',
        username: 'visual-fixture',
        is_admin: false,
        permissions: ['frontend_asset:read'],
      }
      await page.route('**/api/v1/identity/refresh', (route) =>
        route.fulfill({
          json: { access_token: 'visual-fixture', expires_in: 300, user },
        }),
      )
      await page.route('**/api/v1/identity/me', (route) =>
        route.fulfill({ json: user }),
      )
      await page.addInitScript((preference) => {
        localStorage.setItem('verix-language', 'zh-CN')
        localStorage.setItem(
          'verix-density',
          JSON.stringify({ state: { density: 'standard' } }),
        )
        localStorage.setItem(
          'verix-theme',
          JSON.stringify({ state: { preference } }),
        )
      }, theme)
      await page.goto(`/frontend-assets?section=${section}`)
      await expect(
        page.getByRole('heading', { name: heading, exact: true }),
      ).toBeVisible()
      await expect(page.locator('html')).toHaveAttribute('data-theme', theme)
      await page.evaluate(() => document.fonts.ready)
      const filename = `frontend-assets-${section}-${theme}.png`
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
