import { expect } from '@playwright/test'

import { test } from './fixtures'

const username = process.env.VERIX_REAL_AUTH_USER
const password = process.env.VERIX_REAL_AUTH_PASSWORD

test.describe('real user management', () => {
  test.skip(
    !username || !password || !process.env.VERIX_E2E_URL,
    'Requires a seeded VERIX integration stack (VERIX_E2E_URL + admin credentials).',
  )

  test('creates a real user and activates it through a one-time credential', async ({
    page,
    browser,
    baseURL,
  }) => {
    if (!username || !password || !baseURL) {
      throw new Error('Missing real user fixture')
    }
    const candidate = `ui-user-${Date.now()}`
    const initialPassword = 'ui-test-password-123'

    await page.goto('/login')
    await page.getByLabel(/^账号/).fill(username)
    await page.getByLabel(/^密码/).fill(password)
    await page.getByRole('button', { name: '登录工作空间' }).click()
    await expect(page).toHaveURL(/\/app$/)

    await page.goto('/app/settings/users')
    await expect(
      page.getByRole('heading', { name: '用户与权限' }),
    ).toBeVisible()
    await page.getByRole('button', { name: '新建用户' }).click()
    await page.getByRole('textbox', { name: /^账号/ }).fill(candidate)
    await page.getByRole('textbox', { name: /^显示名称/ }).fill('UI Test User')
    await page.getByRole('checkbox', { name: /system-viewer/ }).check()
    await page.getByRole('button', { name: '创建并生成凭据' }).click()

    const code = await page.getByText(/^[a-f0-9]{64}$/).textContent()
    expect(code).toMatch(/^[a-f0-9]{64}$/)

    const roleCode = `ui-role-${Date.now()}`
    await page.goto('/app/settings/roles')
    await expect(
      page.getByRole('heading', { name: '用户与权限' }),
    ).toBeVisible()
    await page.getByRole('button', { name: '新建角色' }).click()
    await page.getByLabel(/^角色标识/).fill(roleCode)
    await page.getByLabel(/^显示名称/).fill('UI 角色验收')
    await page.getByRole('checkbox', { name: /查看系统状态/ }).check()
    await page.getByRole('button', { name: '保存角色' }).click()
    await expect(page.getByText('角色已保存')).toBeVisible()
    await page.getByRole('textbox', { name: '搜索角色' }).fill(roleCode)
    await page.getByRole('button', { name: '搜索', exact: true }).click()
    await expect(
      page.getByRole('cell', { name: new RegExp(roleCode) }),
    ).toBeVisible()
    await page.getByRole('button', { name: 'UI 角色验收 操作' }).click()
    await page.getByRole('menuitem', { name: '删除角色' }).click()
    await page.getByRole('button', { name: '删除', exact: true }).click()
    await expect(page.getByText('角色已删除')).toBeVisible()

    await page.goto('/app/settings/permissions')
    await expect(
      page.getByRole('heading', { name: '用户与权限' }),
    ).toBeVisible()
    await page.getByRole('textbox', { name: '搜索权限' }).fill('查看系统状态')
    await page.getByRole('button', { name: '搜索', exact: true }).click()
    await expect(page.getByText('查看系统状态')).toBeVisible()
    await page.getByRole('button', { name: '详情' }).first().click()
    await expect(page.getByRole('heading', { name: '权限详情' })).toBeVisible()

    await page.goto('/app/account')
    await expect(page.getByRole('heading', { name: '个人设置' })).toBeVisible()
    await page.getByLabel(/^显示名称/).fill('RBAC Admin')
    await page.getByRole('button', { name: '保存修改' }).click()
    await expect(page.getByText('个人资料已保存')).toBeVisible()

    await page.goto('/app/platform/general')
    await expect(page.getByRole('heading', { name: '系统设置' })).toBeVisible()
    const platformName = page.getByLabel(/^平台名称/)
    const originalName = await platformName.inputValue()
    await platformName.fill(`${originalName} QA`)
    await page.getByRole('button', { name: '保存修改' }).click()
    await page.getByRole('button', { name: '确认保存' }).click()
    await expect(page.getByText('系统配置已保存')).toBeVisible()
    await platformName.fill(originalName)
    await page.getByRole('button', { name: '保存修改' }).click()
    const restored = page.waitForResponse(
      (response) =>
        new URL(response.url()).pathname === '/api/v1/system/configuration' &&
        response.request().method() === 'PUT',
    )
    await page.getByRole('button', { name: '确认保存' }).click()
    expect((await restored).ok()).toBe(true)

    await page.goto('/app/platform/audit')
    await expect(page.getByRole('heading', { name: '审计记录' })).toBeVisible()
    await page.goto('/app/platform/tasks')
    await expect(page.getByRole('heading', { name: '维护任务' })).toBeVisible()
    await page.goto('/app/platform/schedule')
    await expect(
      page.getByRole('heading', { name: '已注册调度' }),
    ).toBeVisible()
    await page.goto('/app/platform/health')
    await expect(page.getByRole('heading', { name: '服务健康' })).toBeVisible()
    await page.goto('/app/platform/about')
    await expect(
      page.getByRole('heading', { name: '版本与构建' }),
    ).toBeVisible()

    const userContext = await browser.newContext()
    const userPage = await userContext.newPage()
    await userPage.goto(
      new URL(`/recover?username=${candidate}`, baseURL).toString(),
    )
    await userPage.getByLabel(/^一次性设置凭据/).fill(code ?? '')
    await userPage.getByLabel(/^新密码/).fill(initialPassword)
    await userPage.getByLabel(/^确认新密码/).fill(initialPassword)
    await userPage.getByRole('button', { name: '设置密码' }).click()
    await expect(userPage.getByText('密码已设置')).toBeVisible()

    await userPage.goto(new URL('/login', baseURL).toString())
    await userPage.getByLabel(/^账号/).fill(candidate)
    await userPage.getByLabel(/^密码/).fill(initialPassword)
    await userPage.getByRole('button', { name: '登录工作空间' }).click()
    await expect(userPage).toHaveURL(/\/app$/)
    await expect(
      userPage.getByRole('heading', { name: /欢迎回来，/ }),
    ).toBeVisible()
    await userContext.close()
  })
})
