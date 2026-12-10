import { describe, expect, it } from 'vitest'

import type { AuthUser } from '@/modules/auth'
import {
  buildModulePages,
  buildNavigation,
  buildNavigationLeaves,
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
    ).toEqual(['/app', '/app/ai', '/app/settings', '/app/platform'])
    expect(buildModulePages('settings', admin, { dev: false })).toHaveLength(3)
    expect(buildModulePages('platform', admin, { dev: false })).toHaveLength(7)
    expect(buildModulePages('settings', member, { dev: false })).toHaveLength(0)
    expect(buildModulePages('platform', member, { dev: false })).toHaveLength(0)
  })

  it('flattens authorized leaves for the home quick links and command palette', () => {
    const admin = { ...member, is_admin: true }
    const leaves = buildNavigationLeaves(admin, { dev: false })
    expect(leaves.map((leaf) => leaf.to)).toEqual([
      '/app/ai',
      '/app/settings/users',
      '/app/settings/roles',
      '/app/settings/permissions',
      '/app/platform/health',
      '/app/platform/general',
      '/app/platform/security',
      '/app/platform/audit',
      '/app/platform/tasks',
      '/app/platform/schedule',
      '/app/platform/about',
      '/app/account',
    ])
    expect(
      buildNavigationLeaves(member, { dev: false }).map((leaf) => ({
        id: leaf.id,
        label: leaf.label,
        to: leaf.to,
        moduleId: leaf.moduleId,
        moduleLabel: leaf.moduleLabel,
      })),
    ).toEqual([
      {
        id: 'account',
        label: '个人设置',
        to: '/app/account',
        moduleId: 'account',
        moduleLabel: '个人设置',
      },
    ])
  })

  it('shows AI Hub with any authorized AI read permission', () => {
    const capsReader = {
      ...member,
      permissions: ['ai:capability:read'] as AuthUser['permissions'],
    }
    expect(
      buildNavigation(capsReader, { dev: false }).flatMap((group) =>
        group.items.map((item) => item.to),
      ),
    ).toContain('/app/ai')
    expect(
      buildNavigation(member, { dev: false }).flatMap((group) =>
        group.items.map((item) => item.to),
      ),
    ).not.toContain('/app/ai')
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
