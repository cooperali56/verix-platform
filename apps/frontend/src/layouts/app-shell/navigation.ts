import {
  House,
  Settings2,
  Sparkles,
  UserRound,
  Users,
  type LucideIcon,
} from 'lucide-react'

import type { AuthUser } from '@/modules/auth'
import { hasPermission } from '@/modules/auth'

export type NavigationItem = {
  id: string
  label: string
  to: string
  icon?: LucideIcon
  permission?: string
}

export type NavigationGroup = {
  id: string
  label: string
  items: NavigationItem[]
}

export type ModulePage = {
  id: string
  label: string
  to: string
  permission?: string
}

export type ModuleDefinition = {
  id: string
  label: string
  description?: string
  group: 'workspace' | 'system'
  to: string
  icon: LucideIcon
  permission?: string
  anyPermission?: string[]
  devOnly?: boolean
  hidden?: boolean
  pages: ModulePage[]
}

export type NavigationOptions = {
  dev: boolean
}

export type NavigationLeaf = {
  id: string
  label: string
  to: string
  moduleId: string
  moduleLabel: string
  icon?: LucideIcon
}

type NavigationVisibility = {
  permission?: string
  anyPermission?: string[]
  devOnly?: boolean
}

/**
 * The single navigation registry. Global navigation only renders top-level
 * modules; module pages are rendered by ModuleTabs inside the workspace.
 * Never add a path here before the route exists.
 */
export const AI_HUB_ENTRY_PERMISSIONS = [
  'ai:asset:read',
  'ai:capability:read',
  'ai:run:read',
  'ai:builder:use',
  'ai:resource:read',
  'ai:scene:read',
  'ai:eval:read',
  'ai:quality:read',
] as const

export const navigationRegistry: {
  groups: NavigationGroup[]
  modules: ModuleDefinition[]
} = {
  groups: [
    { id: 'workspace', label: '工作空间', items: [] },
    { id: 'system', label: '系统设置', items: [] },
  ],
  modules: [
    {
      id: 'home',
      label: '首页',
      group: 'workspace',
      to: '/app',
      icon: House,
      pages: [],
    },
    {
      id: 'ai-hub',
      label: 'AI Hub',
      group: 'workspace',
      to: '/app/ai',
      icon: Sparkles,
      // The hub opens with any AI read/use permission; each block and action
      // still checks its own fine-grained permission.
      anyPermission: [...AI_HUB_ENTRY_PERMISSIONS],
      pages: [],
    },
    {
      id: 'settings',
      label: '用户与权限',
      group: 'system',
      to: '/app/settings',
      icon: Users,
      pages: [
        {
          id: 'users',
          label: '用户管理',
          to: '/app/settings/users',
          permission: 'user:read',
        },
        {
          id: 'roles',
          label: '角色管理',
          to: '/app/settings/roles',
          permission: 'role:read',
        },
        {
          id: 'permissions',
          label: '权限管理',
          to: '/app/settings/permissions',
          permission: 'permission:read',
        },
      ],
    },
    {
      id: 'platform',
      label: '系统设置',
      group: 'system',
      to: '/app/platform',
      icon: Settings2,
      pages: [
        {
          id: 'health',
          label: '运行状态',
          to: '/app/platform/health',
          permission: 'system:read',
        },
        {
          id: 'general',
          label: '系统参数',
          to: '/app/platform/general',
          permission: 'config:read',
        },
        {
          id: 'security',
          label: '认证与安全',
          to: '/app/platform/security',
          permission: 'config:read',
        },
        {
          id: 'audit',
          label: '审计日志',
          to: '/app/platform/audit',
          permission: 'audit:read',
        },
        {
          id: 'tasks',
          label: '后台任务',
          to: '/app/platform/tasks',
          permission: 'task:read',
        },
        {
          id: 'schedule',
          label: '调度管理',
          to: '/app/platform/schedule',
          permission: 'task:read',
        },
        {
          id: 'about',
          label: '系统信息',
          to: '/app/platform/about',
          permission: 'system:read',
        },
      ],
    },
    {
      id: 'account',
      label: '个人设置',
      group: 'workspace',
      to: '/app/account',
      icon: UserRound,
      hidden: true,
      pages: [],
    },
  ],
}

export function isNavigationLeafVisible(
  item: NavigationVisibility,
  user: AuthUser | null,
  options: NavigationOptions,
): boolean {
  if (item.devOnly && !options.dev) return false
  if (item.permission && !hasPermission(user, item.permission)) return false
  if (
    item.anyPermission?.length &&
    !item.anyPermission.some((permission) => hasPermission(user, permission))
  ) {
    return false
  }
  return true
}

export function buildModulePages(
  moduleId: string,
  user: AuthUser | null,
  options: NavigationOptions,
): ModulePage[] {
  const module = navigationRegistry.modules.find((item) => item.id === moduleId)
  return (
    module?.pages.filter((page) =>
      isNavigationLeafVisible(page, user, options),
    ) ?? []
  )
}

function moduleVisible(
  module: ModuleDefinition,
  user: AuthUser | null,
  options: NavigationOptions,
): boolean {
  if (module.pages.length > 0) {
    return buildModulePages(module.id, user, options).length > 0
  }
  return isNavigationLeafVisible(module, user, options)
}

export function buildNavigation(
  user: AuthUser | null,
  options: NavigationOptions,
): NavigationGroup[] {
  return navigationRegistry.groups
    .map((group) => ({
      ...group,
      items: navigationRegistry.modules
        .filter((module) => module.group === group.id)
        .filter((module) => !module.hidden)
        .filter((module) => moduleVisible(module, user, options))
        .map((module) => {
          return {
            id: module.id,
            label: module.label,
            to: module.to,
            icon: module.icon,
          }
        }),
    }))
    .filter((group) => group.items.length > 0)
}

/**
 * Flatten the registry into authorized leaves. Used by the home quick links,
 * command palette and recent-visit pruning so every surface shares one policy.
 */
export function buildNavigationLeaves(
  user: AuthUser | null,
  options: NavigationOptions,
): NavigationLeaf[] {
  const leaves: NavigationLeaf[] = []
  for (const module of navigationRegistry.modules) {
    if (module.id === 'home') continue
    if (module.pages.length > 0) {
      for (const page of buildModulePages(module.id, user, options)) {
        leaves.push({
          id: `${module.id}.${page.id}`,
          label: page.label,
          to: page.to,
          moduleId: module.id,
          moduleLabel: module.label,
          icon: module.icon,
        })
      }
      continue
    }
    if (!module.hidden || module.id === 'account') {
      if (isNavigationLeafVisible(module, user, options)) {
        leaves.push({
          id: module.id,
          label: module.label,
          to: module.to,
          moduleId: module.id,
          moduleLabel: module.label,
          icon: module.icon,
        })
      }
    }
  }
  return leaves
}

export function moduleForPath(pathname: string): ModuleDefinition | undefined {
  return navigationRegistry.modules.find((module) => {
    if (module.pages.length === 0) {
      return pathname === module.to
    }
    return (
      pathname === module.to ||
      pathname.startsWith(`${module.to}/`) ||
      module.pages.some(
        (page) => pathname === page.to || pathname.startsWith(`${page.to}/`),
      )
    )
  })
}

export type NavigationLocation = {
  module: ModuleDefinition
  page?: ModulePage
}

export function findNavigationLocation(
  pathname: string,
  user: AuthUser | null,
): NavigationLocation | undefined {
  const module = moduleForPath(pathname)
  if (!module) return undefined
  const page = module.pages.find(
    (item) => pathname === item.to || pathname.startsWith(`${item.to}/`),
  )
  if (page?.permission && !hasPermission(user, page.permission)) {
    return undefined
  }
  return { module, page }
}

export function findNavigationItem(
  pathname: string,
  groups: NavigationGroup[],
): { group: NavigationGroup; item: NavigationItem } | undefined {
  for (const group of groups) {
    for (const item of group.items) {
      if (pathname === item.to || pathname.startsWith(`${item.to}/`)) {
        return { group, item }
      }
    }
  }
  return undefined
}
