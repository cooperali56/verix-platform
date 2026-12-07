import { LayoutDashboard, Palette, type LucideIcon } from 'lucide-react'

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

export type NavigationItem = NavigationLeaf & {
  children?: NavigationLeaf[]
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
    id: 'tools',
    label: '开发工具',
    items: [
      {
        id: 'design-system',
        label: '设计系统',
        to: '/design',
        icon: Palette,
        devOnly: true,
      },
    ],
  },
]

export function isNavigationLeafVisible(
  item: NavigationLeaf,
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
      items: group.items
        .filter((item) => isNavigationLeafVisible(item, user, options))
        .map((item) => ({
          ...item,
          children: item.children?.filter((child) =>
            isNavigationLeafVisible(child, user, options),
          ),
        })),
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
      if (pathname === item.to || pathname.startsWith(`${item.to}/`)) {
        return { group, item }
      }
    }
  }
  return undefined
}
