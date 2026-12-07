import { LayoutDashboard, Settings, Users, type LucideIcon } from 'lucide-react'

import type { AuthUser } from '@/modules/auth'
import { hasPermission } from '@/modules/auth'

export type NavigationLeaf = {
  id: string
  label: string
  to: string
  icon?: LucideIcon
  permission?: string
  devOnly?: boolean
}

export type NavigationItem = {
  id: string
  label: string
  to?: string
  icon?: LucideIcon
  permission?: string
  devOnly?: boolean
  children?: NavigationLeaf[]
}

type NavigationVisibility = {
  permission?: string
  devOnly?: boolean
}

export type NavigationGroup = {
  id: string
  label: string
  items: NavigationItem[]
}

export type NavigationOptions = {
  dev: boolean
}

/**
 * Only routes that actually exist belong here. Future business modules add
 * their own item together with the implemented route and permission.
 */
export const navigationGroups: NavigationGroup[] = [
  {
    id: 'workspace',
    label: '工作空间',
    items: [
      {
        id: 'home',
        label: '首页',
        to: '/app',
        icon: LayoutDashboard,
      },
    ],
  },
  {
    id: 'system',
    label: '平台管理',
    items: [
      {
        id: 'settings',
        label: '系统设置',
        icon: Settings,
        children: [
          {
            id: 'users',
            label: '用户管理',
            to: '/app/settings/users',
            icon: Users,
            permission: 'user:read',
          },
        ],
      },
    ],
  },
]

export function isNavigationLeafVisible(
  item: NavigationVisibility,
  user: AuthUser | null,
  options: NavigationOptions,
): boolean {
  if (item.devOnly && !options.dev) return false
  if (item.permission && !hasPermission(user, item.permission)) return false
  return true
}

export function buildNavigation(
  user: AuthUser | null,
  options: NavigationOptions,
): NavigationGroup[] {
  return navigationGroups
    .map((group) => ({
      ...group,
      items: group.items.flatMap((item) => {
        if (item.children?.length) {
          const children = item.children.filter((child) =>
            isNavigationLeafVisible(child, user, options),
          )
          return children.length > 0 ? [{ ...item, children }] : []
        }
        return isNavigationLeafVisible(item, user, options) ? [item] : []
      }),
    }))
    .filter((group) => group.items.length > 0)
}

export function findNavigationItem(
  pathname: string,
  groups: NavigationGroup[],
): { group: NavigationGroup; item: NavigationItem } | undefined {
  for (const group of groups) {
    for (const item of group.items) {
      for (const child of item.children ?? []) {
        if (pathname === child.to || pathname.startsWith(`${child.to}/`)) {
          return { group, item: { ...child, children: undefined } }
        }
      }
      if (
        item.to &&
        (pathname === item.to || pathname.startsWith(`${item.to}/`))
      ) {
        return { group, item }
      }
    }
  }
  return undefined
}
