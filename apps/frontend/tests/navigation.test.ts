import { describe, expect, it } from 'vitest'

import type { AuthUser } from '@/modules/auth'
import {
  buildNavigation,
  findNavigationItem,
  isNavigationLeafVisible,
  navigationGroups,
} from '@/layouts/app-shell/navigation'

const member: AuthUser = {
  id: '019a0000-0000-7000-8000-000000000001',
  username: 'operator',
  is_admin: false,
  permissions: [],
}

describe('navigation configuration', () => {
  it('only exposes implemented routes and does not add development tools to the formal shell', () => {
    const production = buildNavigation(member, { dev: false })
    expect(
      production.flatMap((group) => group.items.map((item) => item.to)),
    ).toEqual(['/app'])

    const development = buildNavigation(member, { dev: true })
    expect(
      development.flatMap((group) => group.items.map((item) => item.to)),
    ).toEqual(['/app'])
  })

  it('filters items by permission and keeps groups with no visible items out', () => {
    const leaf = {
      id: 'settings',
      label: '设置',
      to: '/settings',
      permission: 'config:read',
    }
    expect(isNavigationLeafVisible(leaf, member, { dev: true })).toBe(false)
    expect(
      isNavigationLeafVisible(
        leaf,
        { ...member, permissions: ['config:read'] as AuthUser['permissions'] },
        { dev: true },
      ),
    ).toBe(true)
    const admin = buildNavigation({ ...member, is_admin: true }, { dev: false })
    expect(admin).toHaveLength(2)
    expect(admin[1]?.items[0]?.children?.[0]?.to).toBe('/app/settings/users')
  })

  it('finds the active group and supports nested items', () => {
    const found = findNavigationItem('/app', navigationGroups)
    expect(found?.item.label).toBe('首页')
    expect(found?.group.label).toBe('工作空间')

    const withChild = [
      {
        ...navigationGroups[0]!,
        items: [
          {
            ...navigationGroups[0]!.items[0]!,
            children: [{ id: 'child', label: '子页面', to: '/app/child' }],
          },
        ],
      },
    ]
    expect(findNavigationItem('/app/child', withChild)?.item.label).toBe(
      '子页面',
    )
  })
})
