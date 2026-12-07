import type { LucideIcon } from 'lucide-react'

import type { Permission } from '@/api/permissions'
import type labels from '@/i18n/workbench/zh-CN.json'

type Label = Exclude<keyof typeof labels, 'platformDescriptions'>
type ProjectPath = `/projects/$projectId${string}`
export const platformSections = ['identityAndAccess', 'systemSettings'] as const

export const navigationGroups = [
  { id: 'business', label: 'business' },
  { id: 'developer', label: 'developerTools' },
  { id: 'platform', label: 'platform' },
] as const satisfies readonly { id: string; label: Label }[]

type NavigationGroup = (typeof navigationGroups)[number]['id'] | 'account'

type SidebarSectionLink = {
  group: Exclude<NavigationGroup, 'account'>
  order: number
  label: Label
  icon: LucideIcon
  hash: string
  permission?: Permission
}

export type WorkspacePage = {
  routeId: string
  group: NavigationGroup
  order: number
  label: Label
  icon: LucideIcon
  permission?: Permission
  platformSection?: (typeof platformSections)[number]
  sidebarLabel?: Label | false
  sidebarLinks?: readonly SidebarSectionLink[]
} & (
  { scope: 'global'; path: string } | { scope: 'project'; path: ProjectPath }
)

export type ProjectLocation = {
  id: string
  name: string
}
