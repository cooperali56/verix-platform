import {
  House,
  Settings2,
  Sparkles,
  UserRound,
  Users,
  type LucideIcon,
} from 'lucide-react'

import { hasPermission, type AuthUser } from '@/modules/auth'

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
  group: 'workspace' | 'system'
  to: string
  icon: LucideIcon
  permission?: string
  anyPermission?: string[]
  hidden?: boolean
  pages: ModulePage[]
}

export type NavigationLeaf = {
  id: string
  label: string
  to: string
  moduleId: string
  moduleLabel: string
  icon?: LucideIcon
}

type VisibilityRule = {
  permission?: string
  anyPermission?: string[]
}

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

/**
 * Single navigation registry for VERIX Atelier.
 * Only routes implemented in the router are declared here.
 */
export const navigationRegistry: {
  groups: NavigationGroup[]
  modules: ModuleDefinition[]
} = {
  groups: [
    { id: 'workspace', label: '工作空间', items: [] },
    { id: 'system', label: '系统管理', items: [] },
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
          label: '权限目录',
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
          label: '关于',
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

export function isNavigationVisible(
  rule: VisibilityRule,
  user: AuthUser | null,
): boolean {
  if (rule.permission && !hasPermission(user, rule.permission)) return false
  if (
    rule.anyPermission?.length &&
    !rule.anyPermission.some((perm) => hasPermission(user, perm))
  ) {
    return false
  }
  return true
}

export function buildNavigation(user: AuthUser | null): NavigationGroup[] {
  return navigationRegistry.groups
    .map((group) => ({
      ...group,
      items: navigationRegistry.modules
        .filter((mod) => mod.group === group.id && !mod.hidden)
        .filter((mod) =>
          mod.pages.length > 0
            ? mod.pages.some((page) => isNavigationVisible(page, user))
            : isNavigationVisible(mod, user),
        )
        .map((mod) => ({
          id: mod.id,
          label: mod.label,
          to: mod.to,
          icon: mod.icon,
        })),
    }))
    .filter((group) => group.items.length > 0)
}

export function buildNavigationLeaves(user: AuthUser | null): NavigationLeaf[] {
  const leaves: NavigationLeaf[] = []
  for (const mod of navigationRegistry.modules) {
    if (mod.pages.length > 0) {
      for (const page of mod.pages) {
        if (isNavigationVisible(page, user)) {
          leaves.push({
            id: `${mod.id}.${page.id}`,
            label: page.label,
            to: page.to,
            moduleId: mod.id,
            moduleLabel: mod.label,
            icon: mod.icon,
          })
        }
      }
      continue
    }
    if (isNavigationVisible(mod, user)) {
      leaves.push({
        id: mod.id,
        label: mod.label,
        to: mod.to,
        moduleId: mod.id,
        moduleLabel: mod.hidden ? '个人中心' : mod.label,
        icon: mod.icon,
      })
    }
  }
  return leaves
}

export function findNavigationItem(
  pathname: string,
  groups: NavigationGroup[],
):
  | { group: NavigationGroup; item: NavigationItem; page?: ModulePage }
  | undefined {
  let best:
    | { group: NavigationGroup; item: NavigationItem; page?: ModulePage }
    | undefined

  for (const group of groups) {
    for (const item of group.items) {
      const exact = pathname === item.to
      const nested = item.to !== '/app' && pathname.startsWith(`${item.to}/`)
      if (!exact && !nested) continue
      if (best && item.to.length <= best.item.to.length) continue
      const mod = navigationRegistry.modules.find((m) => m.id === item.id)
      const page = mod?.pages.find(
        (p) => pathname === p.to || pathname.startsWith(`${p.to}/`),
      )
      best = { group, item, page }
    }
  }
  if (
    !best &&
    (pathname === '/app/account' || pathname.startsWith('/app/account/'))
  ) {
    const mod = navigationRegistry.modules.find((m) => m.id === 'account')
    if (mod) {
      return {
        group: { id: 'account', label: '个人中心', items: [] },
        item: { id: mod.id, label: mod.label, to: mod.to, icon: mod.icon },
      }
    }
  }
  return best
}
