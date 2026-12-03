import { expect } from '@playwright/test'

import { test } from './fixtures'

test.use({ trace: 'off', screenshot: 'off' })

const cases = [
  { actor: 'admin', administrator: true, canReadAssets: true },
  { actor: 'reader', administrator: false, canReadAssets: true },
  { actor: 'member', administrator: false, canReadAssets: false },
] as const

for (const { actor, administrator, canReadAssets } of cases) {
  test(`frontend asset permission for real ${actor} account`, async ({
    page,
    baseURL,
    browserName,
  }) => {
    test.skip(
      !process.env.VERIX_E2E_PASSWORD,
      'Requires seeded integration accounts',
    )
    if (!baseURL) throw new Error('Missing integration base URL')
    const username = `assets-${actor}-${browserName}`
    const login = await page.request.post('/api/v1/identity/login', {
      headers: { Origin: baseURL, 'X-Verix-CSRF': '1' },
      data: { username, password: process.env.VERIX_E2E_PASSWORD },
    })
    expect(login.status()).toBe(200)
    const { access_token } = (await login.json()) as { access_token: string }
    const headers = { Authorization: `Bearer ${access_token}` }
    const me = await page.request.get('/api/v1/identity/me', { headers })
    expect(me.status()).toBe(200)
    const principal = (await me.json()) as {
      username: string
      is_admin: boolean
      permissions: string[]
    }
    expect(principal).toMatchObject({ username, is_admin: administrator })
    expect(principal.permissions.includes('frontend_asset:read')).toBe(
      canReadAssets,
    )
    if (!administrator) {
      expect(principal.permissions).toEqual(
        canReadAssets ? ['frontend_asset:read'] : [],
      )
      expect(
        (
          await page.request.get('/api/v1/identity/roles', { headers })
        ).status(),
      ).toBe(403)
    }

    await page.addInitScript(() =>
      localStorage.setItem('verix-language', 'zh-CN'),
    )
    await page.goto('/frontend-assets?section=components')
    const navigation = page.getByRole('navigation', {
      name: '工作区',
      exact: true,
    })
    const assetLink = navigation.getByRole('link', {
      name: '前端资产',
      exact: true,
    })
    await expect(navigation).toBeVisible()
    if (canReadAssets) {
      await expect(page.getByTestId('frontend-assets-page')).toBeVisible()
      await expect(assetLink).toBeVisible()
      await assetLink.click()
      await expect(
        page.getByRole('heading', { name: /资产总览|前端资产/ }).first(),
      ).toBeVisible()
    } else {
      await expect(
        page.getByRole('heading', { name: '无权访问' }),
      ).toBeVisible()
      await expect(assetLink).toHaveCount(0)
      await expect(page.getByTestId('frontend-assets-page')).toHaveCount(0)
    }
  })
}
