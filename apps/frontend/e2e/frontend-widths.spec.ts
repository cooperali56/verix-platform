import { mkdir, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'

import { expect, type Page } from '@playwright/test'

import { workbenchTest as test } from './fixtures'

const scenarios = [
  ['assets', '/frontend-assets', '前端资产'],
  ['users', '/users', '用户管理'],
  ['roles', '/roles', '角色与权限'],
  ['permission-matrix', '/roles#permission-matrix', '权限矩阵'],
  ['monitoring', '/system-monitoring', '系统监控'],
  ['audit', '/audit', '审计中心'],
  ['system-settings', '/system-settings', '系统设置'],
  ['workbench', '/', '概览'],
] as const

const permissions = [
  'frontend_asset:read',
  'user:read',
  'role:read',
  'task:read',
  'system:read',
  'audit:read',
  'config:read',
]
const role = {
  id: '4b12c801-80ad-420a-8a95-dd9adce7e433',
  business_number: 'ROL-000001',
  name: '支持团队',
  builtin: false,
  permissions,
}
const time = '2026-12-03T02:00:00Z'

async function mockReadOnlyData(page: Page) {
  const user = {
    id: '94d70594-f838-4dc5-a241-44374b997ace',
    username: 'layout-fixture',
    is_admin: false,
    permissions,
  }
  const accounts = [user.id, role.id].map((id, index) => ({
    id,
    business_number: index === 0 ? 'USR-000001' : 'USR-000002',
    username: index === 0 ? 'layout-fixture' : 'support-fixture',
    display_name: index === 0 ? '布局样例' : '支持团队',
    enabled: true,
    created_at: time,
    roles: [role.id],
  }))
  const event = {
    id: role.id,
    actor_id: user.id,
    action: 'role.create',
    module: 'rbac',
    category: 'operation',
    resource: 'role',
    resource_id: role.id,
    occurred_at: time,
    outcome: 'success',
    request_id: role.id,
    source_ip: null,
    status_code: 201,
    before: null,
    after: null,
  }
  const data = {
    '/identity/refresh': {
      access_token: 'layout-fixture',
      expires_in: 300,
      user,
    },
    '/identity/me': user,
    '/identity/roles': {
      roles: [
        role,
        {
          ...role,
          id: user.id,
          name: '观察团队',
          permissions: ['system:read'],
        },
      ],
      permissions,
      protected_permissions: [],
    },
    '/identity/users': {
      items: accounts,
      total: accounts.length,
      offset: 0,
      limit: 20,
    },
    '/audit/catalog': [
      { action: event.action, module: event.module, category: event.category },
    ],
    '/audit/events': { items: [event], total: 1, offset: 0, limit: 20 },
    '/system/configuration': {
      version: 1,
      values: { platform_name: 'VERIX' },
      definitions: {
        platform_name: {
          group: 'platform',
          default: 'VERIX',
          kind: 'text',
          max_length: 48,
        },
      },
    },
    '/system/defaults': {
      version: 1,
      platform_name: 'VERIX',
      default_theme: 'light',
      default_locale: 'zh-CN',
      default_density: 'standard',
    },
  }
  for (const [path, json] of Object.entries(data))
    await page.route(
      (url) => url.pathname === '/api/v1' + path,
      (route) => route.fulfill({ json }),
    )
}

test('keeps eight representative pages within the workspace at six widths', async ({
  page,
  browserName,
}, testInfo) => {
  test.setTimeout(120_000)
  const evidence = resolve(
    import.meta.dirname,
    '../../../artifacts/p06-fe-03/widths',
  )
  const capture =
    browserName === 'chromium' && process.env.VERIX_WIDTH_EVIDENCE === '1'
  if (capture) await mkdir(evidence, { recursive: true })
  await mockReadOnlyData(page)
  const measurements = []
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  for (const width of [390, 768, 1280, 1440, 1920, 2560]) {
    await page.setViewportSize({ width, height: 900 })
    for (const [name, route, heading] of scenarios) {
      await page.goto(route)
      const title = page.getByRole('heading', {
        name: heading,
        level: 1,
        exact: true,
      })
      await expect(title).toBeVisible()
      if (name === 'users' || name === 'audit' || name === 'permission-matrix')
        await expect(page.getByRole('table')).toBeVisible()
      if (name === 'system-settings')
        await expect(page.getByLabel('平台名称')).toBeVisible()
      if (name === 'roles')
        await expect(
          page.getByText(role.name, { exact: true }).first(),
        ).toBeVisible()
      await page.evaluate(() => document.fonts.ready.then(() => undefined))
      const dimensions = await title.evaluate((h1) => {
        const rect = (element: Element) => element.getBoundingClientRect()
        const optionalRect = (selector: string) => {
          const element = document.querySelector(selector)
          return element ? rect(element) : null
        }
        const root = document.documentElement
        const main = document.querySelector('.workspace-main')!
        const content = h1.closest('.page')!
        const box = rect(content)
        const styles = getComputedStyle(content)
        const grid = document.querySelector('.workbench')!
        return {
          viewport: root.clientWidth,
          documentOverflow: root.scrollWidth - root.clientWidth,
          shellWidth: rect(grid).width,
          railWidth: optionalRect('.workbench > aside')?.width ?? 0,
          railCollapsed: grid.getAttribute('data-collapsed'),
          workspaceWidth: rect(document.querySelector('.workspace')!).width,
          copilotWidth: optionalRect('.copilot-panel')?.width ?? 0,
          dividerWidth: optionalRect('.resize-handle')?.width ?? 0,
          mainWidth: main.clientWidth,
          mainOverflow: main.scrollWidth - main.clientWidth,
          pageWidth: box.width,
          pageMaxWidth: styles.maxWidth,
          pageContentWidth:
            box.width -
            parseFloat(styles.paddingLeft) -
            parseFloat(styles.paddingRight),
          pageInset: parseFloat(styles.paddingLeft),
          leftGap: box.left - rect(main).left,
          titleX: rect(h1).left,
          tabX: optionalRect('.workspace-main [role=tablist]')?.left ?? null,
          tableContainerX:
            optionalRect(
              '.workspace-main .data-table, .workspace-main .role-columns, .workspace-main section[aria-labelledby=permission-matrix]',
            )?.left ?? null,
          scrollRegions: [
            ...main.querySelectorAll<HTMLElement>(
              '[role=region], [role=tablist]',
            ),
          ]
            .filter((element) => element.scrollWidth > element.clientWidth + 1)
            .map((element) => ({
              label:
                element.getAttribute('aria-label') ??
                element.getAttribute('aria-labelledby'),
              clientWidth: element.clientWidth,
              scrollWidth: element.scrollWidth,
            })),
        }
      })
      measurements.push({ browserName, name, route, width, ...dimensions })
      expect
        .soft(dimensions.documentOverflow, name + ' document @ ' + width)
        .toBeLessThanOrEqual(1)
      expect
        .soft(dimensions.mainOverflow, name + ' main @ ' + width)
        .toBeLessThanOrEqual(1)
      expect
        .soft(dimensions.leftGap, name + ' page starts at left @ ' + width)
        .toBeLessThanOrEqual(1)
      if (dimensions.tabX !== null)
        expect
          .soft(
            Math.abs(dimensions.tabX - dimensions.titleX),
            name + ' tabs/title @ ' + width,
          )
          .toBeLessThanOrEqual(1)
      if (dimensions.tableContainerX !== null)
        expect
          .soft(
            Math.abs(dimensions.tableContainerX - dimensions.titleX),
            name + ' table/title @ ' + width,
          )
          .toBeLessThanOrEqual(1)
      if (
        [
          'assets',
          'users',
          'roles',
          'permission-matrix',
          'audit',
          'system-settings',
        ].includes(name)
      ) {
        expect
          .soft(dimensions.pageMaxWidth, name + ' page @ ' + width)
          .toBe('none')
        expect
          .soft(
            Math.abs(dimensions.pageWidth - dimensions.mainWidth),
            name + ' page width @ ' + width,
          )
          .toBeLessThanOrEqual(1)
      }
      if (capture)
        await page.screenshot({
          path: resolve(evidence, name + '-' + width + '.png'),
          animations: 'disabled',
          caret: 'hide',
        })
    }
  }
  const matrix = JSON.stringify(measurements, null, 2) + '\n'
  await testInfo.attach('width measurements', {
    body: matrix,
    contentType: 'application/json',
  })
  if (capture) await writeFile(resolve(evidence, 'matrix.json'), matrix)
  expect(errors).toEqual([])
})
