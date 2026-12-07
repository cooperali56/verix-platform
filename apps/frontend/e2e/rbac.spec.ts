import { mkdir } from 'node:fs/promises'
import { resolve } from 'node:path'

import AxeBuilder from '@axe-core/playwright'
import { expect, type Page } from '@playwright/test'

import { test } from './fixtures'

test.use({ trace: 'off', screenshot: 'off' })

async function signIn(page: Page, baseURL: string, username: string) {
  const password = process.env.VERIX_E2E_PASSWORD
  if (!password) throw new Error('Run through the repository integration entry')
  const response = await page.request.post('/api/v1/identity/login', {
    headers: { Origin: baseURL, 'X-Verix-CSRF': '1' },
    data: { username, password },
  })
  expect(response.status()).toBe(200)
  const { access_token } = (await response.json()) as { access_token: string }
  return { Authorization: `Bearer ${access_token}` }
}

test('role catalog gates actions and manages assignments with both themes', async ({
  page,
  baseURL,
  browserName,
}) => {
  test.skip(!process.env.VERIX_E2E_URL, 'Requires integration stack')
  if (!baseURL) throw new Error('Missing integration base URL')
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  await signIn(page, baseURL, `rbac-${browserName}`)
  await page.setViewportSize({ width: 1366, height: 768 })
  await page.goto('/roles')
  await expect(page).toHaveTitle(/VERIX/)
  const heading = page.getByRole('heading', { name: '角色管理' })
  await expect(heading).toBeVisible()
  const platform = page.getByRole('button', { name: '平台管理', exact: true })
  if ((await platform.getAttribute('aria-expanded')) === 'false')
    await platform.click()
  await page.getByRole('link', { name: '权限矩阵' }).click()
  await expect(page.getByRole('table')).toBeVisible()
  await page.getByRole('link', { name: '角色管理' }).click()
  await expect(
    page
      .getByRole('navigation', { name: '工作区', exact: true })
      .getByRole('button', { name: '平台管理' }),
  ).toBeVisible()
  await expect(
    page
      .getByRole('listitem')
      .filter({ hasText: '超级管理员' })
      .getByRole('button', { name: /编辑角色|删除角色/ }),
  ).toHaveCount(0)

  const roleName = `QA ${browserName}`
  await page.getByRole('button', { name: '新建角色', exact: true }).click()
  const dialog = page.getByRole('dialog')
  await expect(dialog.getByLabel('角色名称')).toBeFocused()
  await dialog.getByLabel('角色名称').fill(roleName)
  await dialog.getByLabel('查看系统健康').check()
  await expect(dialog.getByLabel('分配成员角色')).toHaveCount(0)
  await dialog.getByRole('button', { name: '保存修改' }).click()
  const row = page.getByRole('listitem').filter({ hasText: roleName })
  await expect(row).toBeVisible()
  await row.getByRole('button', { name: roleName }).click()
  const number = (
    await page.getByRole('button', { name: /^复制 ROL-/ }).innerText()
  ).trim()
  const roleSearch = page.getByRole('searchbox', {
    name: '搜索名称或 ROL 编号',
  })
  await roleSearch.fill(number.toLowerCase())
  await expect(row).toBeVisible()
  await expect(
    page.getByRole('listitem').filter({ hasText: '超级管理员' }),
  ).toHaveCount(0)
  await roleSearch.clear()

  await page.getByRole('button', { name: '编辑角色' }).click()
  await dialog.getByLabel('查看角色', { exact: true }).check()
  await dialog.getByRole('button', { name: '保存修改' }).click()
  await page.getByRole('link', { name: '权限矩阵' }).click()
  await expect(page.getByRole('columnheader', { name: roleName })).toBeVisible()
  await page.getByRole('link', { name: '角色管理' }).click()
  await row.getByRole('button', { name: roleName }).click()
  await page.getByRole('link', { name: '查看成员' }).click()
  await expect(page.getByLabel('角色', { exact: true })).not.toHaveValue('')
  await page.getByLabel('角色', { exact: true }).selectOption('')
  await page.getByRole('searchbox').fill(`rbac-assignee-${browserName}`)
  await page
    .getByRole('button', { name: `rbac-assignee-${browserName}`, exact: true })
    .click()

  const member = dialog
  await member.getByLabel('系统观察员').check()
  await member.getByLabel(roleName).check()
  await member.getByRole('button', { name: '保存修改' }).click()
  await expect(page.getByText('成员角色已保存。')).toBeVisible()
  await member.getByLabel(roleName).uncheck()
  await member.getByRole('button', { name: '保存修改' }).click()
  await expect(member.getByRole('button', { name: '保存修改' })).toBeDisabled()

  await page.goto('/roles')
  await row.getByRole('button', { name: roleName }).click()
  await expect(heading).toBeVisible()
  const artifacts = resolve(import.meta.dirname, '../../../artifacts/p05-02')
  if (browserName === 'chromium') {
    await mkdir(artifacts, { recursive: true })
    await page.evaluate(() => document.fonts.ready.then(() => undefined))
    await page.screenshot({ path: resolve(artifacts, 'roles-light-zh-CN.png') })
  }
  const scan = () =>
    new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze()
  expect((await scan()).violations).toEqual([])

  await page.getByRole('button', { name: '个人中心', exact: true }).click()
  await page
    .getByRole('menuitem', { name: '主题', exact: true })
    .press('ArrowRight')
  await page.getByRole('menuitemradio', { name: '深色' }).click()
  await page.getByRole('button', { name: '个人中心', exact: true }).click()
  await page
    .getByRole('menuitem', { name: '语言', exact: true })
    .press('ArrowRight')
  await page.getByRole('menuitemradio', { name: 'English' }).click()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  await expect(
    page.getByRole('heading', { name: 'Role management' }),
  ).toBeVisible()
  if (browserName === 'chromium') {
    await page.evaluate(() => document.fonts.ready.then(() => undefined))
    await page.screenshot({ path: resolve(artifacts, 'roles-dark-en-US.png') })
    await page.getByRole('button', { name: 'Edit role' }).click()
    await expect(dialog).toBeVisible()
    await page.screenshot({
      animations: 'disabled',
      path: resolve(artifacts, 'role-editor-dark-en-US.png'),
    })
    await dialog.getByRole('button', { name: 'Cancel' }).click()
  }
  expect((await scan()).violations).toEqual([])
  await page.setViewportSize({ width: 390, height: 780 })
  await expect(page.getByRole('button', { name: 'New role' })).toBeVisible()
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth))
    .toBeLessThanOrEqual(390)
  await page.getByRole('button', { name: 'Delete role' }).click()
  await dialog.getByRole('button', { name: 'Delete role' }).click()
  await expect(row).toHaveCount(0)
  expect(errors).toEqual([])
})

test('viewer sees a bilingual denial, with no role menu or mutation controls', async ({
  page,
  baseURL,
  browserName,
}) => {
  test.skip(!process.env.VERIX_E2E_URL, 'Requires integration stack')
  if (!baseURL) throw new Error('Missing integration base URL')
  const headers = await signIn(page, baseURL, `p05-${browserName}`)
  await page.goto('/roles')
  await expect(page.getByRole('heading', { name: '无权访问' })).toBeVisible()
  await expect(
    page.getByRole('link', { name: '角色管理', exact: true }),
  ).toHaveCount(0)
  await expect(page.getByRole('button', { name: '新建角色' })).toHaveCount(0)
  expect(
    (await page.request.get('/api/v1/identity/roles', { headers })).status(),
  ).toBe(403)
  expect(
    (
      await page.request.post('/api/v1/identity/roles', {
        headers,
        data: { name: 'Denied', permissions: [] },
      })
    ).status(),
  ).toBe(403)
  await page.getByRole('button', { name: '个人中心', exact: true }).click()
  await page
    .getByRole('menuitem', { name: '语言', exact: true })
    .press('ArrowRight')
  await page.getByRole('menuitemradio', { name: 'English' }).click()
  await expect(
    page.getByRole('heading', { name: 'Access denied' }),
  ).toBeVisible()
})
