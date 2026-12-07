import { describe, expect, it } from 'vitest'

import type { AuthUser } from '@/modules/auth'
import {
  buildModulePages,
  buildNavigation,
  findNavigationItem,
  findNavigationLocation,
  isNavigationLeafVisible,
  navigationRegistry,
} from '@/layouts/app-shell/navigation'

const member: AuthUser = {
  id: '019a0000-0000-7000-8000-000000000001',
  username: 'operator',
  is_admin: false,
  permissions: [],
}

describe('navigation registry', () => {
  it('keeps the global sidebar to top-level modules only', () => {
    const production = buildNavigation(member, { dev: false })
    expect(
      production.flatMap((group) => group.items.map((item) => item.label)),
    ).toEqual(['首页'])
    expect(
      production.flatMap((group) => group.items.map((item) => item.to)),
    ).toEqual(['/app'])
    expect(
      navigationRegistry.modules.find((item) => item.id === 'settings')?.pages,
    ).toHaveLength(3)
  })

  it('derives the system module and module page from permissions', () => {
    const admin = { ...member, is_admin: true }
    const production = buildNavigation(admin, { dev: false })
    expect(
      production.flatMap((group) => group.items.map((item) => item.to)),
    ).toEqual(['/app', '/app/settings', '/app/platform'])
    expect(buildModulePages('settings', admin, { dev: false })).toHaveLength(3)
    expect(buildModulePages('platform', admin, { dev: false })).toHaveLength(7)
    expect(buildModulePages('settings', member, { dev: false })).toHaveLength(0)
    expect(buildModulePages('platform', member, { dev: false })).toHaveLength(0)
  })

  it('filters leaf visibility and finds module breadcrumbs', () => {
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

    const location = findNavigationLocation('/app/settings/users', {
      ...member,
      is_admin: true,
    })
    expect(location?.module.label).toBe('用户与权限')
    expect(location?.page?.label).toBe('用户管理')
    expect(
      findNavigationItem('/app', buildNavigation(member, { dev: false }))?.item
        .label,
    ).toBe('首页')
  })
})
