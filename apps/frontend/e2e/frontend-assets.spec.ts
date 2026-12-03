import { mkdir, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'

import { expect } from '@playwright/test'

import { test } from './fixtures'

const sections = [
  'overview',
  'design',
  'components',
  'visualization',
  'layouts',
  'motion',
  'patterns',
  'pages',
  'guidelines',
] as const

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() =>
    localStorage.setItem('verix-language', 'zh-CN'),
  )
  const user = {
    id: 'asset-fixture',
    username: 'asset-fixture',
    is_admin: false,
    permissions: [
      'frontend_asset:read',
      'user:read',
      'role:read',
      'config:read',
    ],
  }
  await page.route('**/api/v1/identity/refresh', (route) =>
    route.fulfill({
      json: { access_token: 'asset-fixture', expires_in: 300, user },
    }),
  )
  await page.route('**/api/v1/identity/me', (route) =>
    route.fulfill({ json: user }),
  )
})

test('eight asset sections render with live isolated controls and screenshots', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  const businessWrites: string[] = []
  page.on('request', (request) => {
    if (
      request.method() !== 'GET' &&
      !request.url().includes('/identity/refresh')
    )
      businessWrites.push(`${request.method()} ${request.url()}`)
  })
  const evidence = test.info().outputPath('screenshots')
  await mkdir(evidence, { recursive: true })
  for (const section of sections) {
    await page.goto(`/frontend-assets?section=${section}`)
    await expect(page.getByTestId('frontend-assets-page')).toBeVisible()
    await expect(
      page
        .getByRole('navigation', { name: '前端资产' })
        .getByRole('button', { name: pageSectionName(section) }),
    ).toHaveAttribute('aria-current', 'page')
    await page.evaluate(() => document.fonts.ready)
    if (test.info().project.name === 'chromium')
      await page.screenshot({
        path: resolve(evidence, `${section}-1440.png`),
        fullPage: true,
      })
  }

  await page.goto('/frontend-assets')
  await page
    .getByRole('textbox', { name: '搜索名称、ID、源码路径或说明' })
    .fill('component.shared.button')
  await page
    .getByRole('button', { name: /Button component.shared.button/ })
    .click()
  await expect(page).toHaveURL(/section=components/)
  await page.getByLabel('样式').selectOption('outline')
  await page.getByRole('button', { name: '示例操作' }).click()
  await expect(page.getByText('点击次数：1')).toBeVisible()
  await expect(page.getByText('variant="outline"')).toBeVisible()
  if (test.info().project.name === 'chromium') {
    await page.context().grantPermissions(['clipboard-read', 'clipboard-write'])
    await page.getByRole('button', { name: '复制代码' }).click()
    await expect(page.getByRole('button', { name: '已复制' })).toBeVisible()
    expect(await page.evaluate(() => navigator.clipboard.readText())).toContain(
      'variant="outline"',
    )
  }

  await page.goto('/frontend-assets?section=patterns')
  await page.getByLabel('筛选名称').fill('Mira')
  await expect(page.getByText('Mira Lee')).toBeVisible()
  await expect(page.getByText('Alex Chen')).toHaveCount(0)
  await page.getByRole('button', { name: '模拟提交' }).click()
  await expect(
    page.getByText('已完成模拟提交，没有发送业务请求。'),
  ).toBeVisible()
  await page.getByRole('button', { name: '运行示例任务' }).click()
  await expect(page.getByText('请输入任务名称。')).toBeVisible()
  await page.getByLabel('任务名称').fill('Example')
  await page.getByRole('button', { name: '运行示例任务' }).click()
  await expect(page.getByRole('progressbar')).toBeVisible()
  await expect(page.getByText('示例任务执行成功。')).toBeVisible()
  await page.getByLabel('模拟执行失败').check()
  await page.getByRole('button', { name: '运行示例任务' }).click()
  await expect(page.getByText('示例任务执行失败，可再次提交。')).toBeVisible()

  await page.goto('/frontend-assets?section=motion')
  await page.getByLabel('时长').fill('600')
  await page.getByLabel('缓动').selectOption('linear')
  await page.getByRole('button', { name: '播放' }).click()
  const dialog = page.getByRole('dialog')
  await expect(dialog).toBeVisible()
  await expect
    .poll(() =>
      dialog.evaluate((node) =>
        Number.parseFloat(getComputedStyle(node).animationDuration),
      ),
    )
    .toBe(0.00001)
  await page.keyboard.press('Escape')
  await expect(dialog).toBeHidden()
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.getByRole('button', { name: '播放' }).click()
  await expect(dialog).toHaveCSS('animation-duration', '0.6s')

  await page.goto(
    '/frontend-assets?section=layouts&asset=layout.preview.master',
  )
  await expect(
    page.getByText('主从布局', { exact: true }).first(),
  ).toBeVisible()
  await page.getByRole('button', { name: '记录 2', exact: true }).click()
  await expect(page.getByRole('heading', { name: '详情 2' })).toBeVisible()
  await page.getByLabel('模拟窄容器').check()
  await expect(page.getByRole('heading', { name: '详情 2' })).toBeVisible()
  if (test.info().project.name === 'chromium') {
    await page.getByRole('button', { name: '全屏画布', exact: true }).click()
    const toggle = page.getByRole('button', { name: '切换全屏' })
    await toggle.click()
    await expect
      .poll(() => page.evaluate(() => Boolean(document.fullscreenElement)))
      .toBe(true)
    await toggle.click()
    await expect
      .poll(() => page.evaluate(() => Boolean(document.fullscreenElement)))
      .toBe(false)
  }
  expect(businessWrites).toEqual([])
})

test('width strategies remain left aligned and do not overflow the workspace', async ({
  page,
}) => {
  const evidence = test.info().outputPath('screenshots')
  await mkdir(evidence, { recursive: true })
  const measurements = []
  for (const width of [390, 1024, 1280, 1440, 1920, 2560]) {
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/frontend-assets?section=layouts')
    await expect(page.getByTestId('frontend-assets-page')).toBeVisible()
    const box = await page
      .locator('.page-layout-workspace')
      .first()
      .boundingBox()
    expect(box).not.toBeNull()
    expect(box!.x).toBeGreaterThanOrEqual(0)
    expect(box!.x + box!.width).toBeLessThanOrEqual(width + 1)
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 1,
    )
    expect(overflow).toBe(false)
    const workspace = await page.locator('.workspace-main').boundingBox()
    expect(workspace).not.toBeNull()
    expect(Math.abs(workspace!.x - box!.x)).toBeLessThanOrEqual(1)
    measurements.push({
      width,
      workspace: workspace!.width,
      content: box!.width,
      left: box!.x,
    })
    if (width === 1920 && test.info().project.name === 'chromium') {
      const baseline = await page.addStyleTag({
        content:
          '[data-testid="frontend-assets-page"] { max-width: 72rem; margin-inline: auto; }',
      })
      await page.screenshot({
        path: resolve(evidence, 'layouts-1920-reconstructed-baseline.png'),
      })
      await baseline.evaluate((style) => style.parentNode?.removeChild(style))
    }
    if (test.info().project.name === 'chromium')
      await page.screenshot({
        path: resolve(evidence, `layouts-${width}.png`),
        fullPage: true,
      })
  }
  if (test.info().project.name === 'chromium')
    await writeFile(
      resolve(evidence, 'widths.json'),
      JSON.stringify(measurements, null, 2) + '\n',
    )
})

test('frontend asset permission gates navigation and direct route', async ({
  page,
}) => {
  await page.route('**/api/v1/identity/refresh', (route) =>
    route.fulfill({
      json: {
        access_token: 'no-asset-permission',
        expires_in: 300,
        user: {
          id: 'limited',
          username: 'limited',
          is_admin: false,
          permissions: ['system:read'],
        },
      },
    }),
  )
  await page.route('**/api/v1/identity/me', (route) =>
    route.fulfill({
      json: {
        id: 'limited',
        username: 'limited',
        is_admin: false,
        permissions: ['system:read'],
      },
    }),
  )
  await page.goto('/frontend-assets')
  await expect(page.getByTestId('frontend-assets-page')).toHaveCount(0)
  await expect(page.getByRole('heading', { name: '无权访问' })).toBeVisible()
  await expect(page.getByRole('link', { name: '前端资产' })).toHaveCount(0)
})

function pageSectionName(section: (typeof sections)[number]) {
  return {
    overview: '资产总览',
    design: '设计语言',
    components: '组件库',
    visualization: '数据可视化',
    layouts: '布局系统',
    motion: '动效系统',
    patterns: '交互模式',
    pages: '页面范例',
    guidelines: '开发规范',
  }[section]
}
