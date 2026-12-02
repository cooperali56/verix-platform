import type { LucideIcon } from 'lucide-react'

import type { Permission } from '@/api/permissions'
import type labels from '@/i18n/workbench/zh-CN.json'

type Label = keyof typeof labels
type ProjectPath = `/projects/$projectId${string}`
type PlatformGroup = 'identityAndAccess' | 'systemOperations'

export const navigationGroups = [
  { id: 'business', label: 'business' },
  { id: 'platform', label: 'platform' },
] as const satisfies readonly { id: string; label: Label }[]

type NavigationGroup = (typeof navigationGroups)[number]['id'] | 'account'

type SidebarSectionLink = {
  group: Exclude<NavigationGroup, 'account'>
  order: number
  label: Label
  icon: LucideIcon
  hash: string
  sidebarGroup?: PlatformGroup
  permission?: Permission
}

export type WorkspacePage = {
  routeId: string
  group: NavigationGroup
  order: number
  label: Label
  icon: LucideIcon
  permission?: Permission
  sidebarGroup?: PlatformGroup
  sidebarLabel?: Label | false
  sidebarLinks?: readonly SidebarSectionLink[]
} & (
  { scope: 'global'; path: string } | { scope: 'project'; path: ProjectPath }
)

export type ProjectLocation = {
  id: string
  name: string
}
