import type { LucideIcon } from 'lucide-react'
import {
  Activity,
  CalendarClock,
  Info,
  KeyRound,
  ListChecks,
  ScrollText,
  Settings,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  UserRound,
  Users,
} from 'lucide-react'

import type { AuthUser } from '@/modules/auth'
import {
  buildNavigationLeaves,
  type NavigationLeaf,
} from '@/layouts/app-shell/navigation'

export type HomeLinkTone =
  'information' | 'intelligence' | 'warning' | 'action' | 'success'

export type HomeLink = NavigationLeaf & {
  description: string
  displayIcon: LucideIcon
  tone: HomeLinkTone
  keywords: string[]
}

const META: Record<
  string,
  {
    description: string
    icon: LucideIcon
    tone: HomeLinkTone
    keywords?: string[]
  }
> = {
  'ai-hub': {
    description: '使用或创建 AI 能力',
    icon: Sparkles,
    tone: 'action',
    keywords: ['AI', 'AI Hub', '工作空间', 'capability'],
  },
  'settings.users': {
    description: '账号、状态与角色',
    icon: Users,
    tone: 'information',
    keywords: ['用户', '账号', 'user'],
  },
  'settings.roles': {
    description: '角色与授权范围',
    icon: ShieldCheck,
    tone: 'intelligence',
    keywords: ['角色', '授权', 'role'],
  },
  'settings.permissions': {
    description: '权限目录与关联',
    icon: KeyRound,
    tone: 'warning',
    keywords: ['权限', 'permission'],
  },
  'platform.general': {
    description: '平台参数与默认值',
    icon: SlidersHorizontal,
    tone: 'action',
    keywords: ['系统参数', '配置', 'config'],
  },
  'platform.security': {
    description: '登录阈值与安全策略',
    icon: ShieldAlert,
    tone: 'warning',
    keywords: ['认证', '安全', 'security'],
  },
  'platform.audit': {
    description: '操作、登录与安全事件',
    icon: ScrollText,
    tone: 'intelligence',
    keywords: ['审计', '日志', 'audit'],
  },
  'platform.tasks': {
    description: '后台任务与执行记录',
    icon: ListChecks,
    tone: 'information',
    keywords: ['任务', 'task'],
  },
  'platform.schedule': {
    description: '周期任务与开关',
    icon: CalendarClock,
    tone: 'warning',
    keywords: ['调度', 'schedule'],
  },
  'platform.health': {
    description: '依赖与运行状态',
    icon: Activity,
    tone: 'success',
    keywords: ['健康', '运行', 'health'],
  },
  'platform.about': {
    description: '版本与平台信息',
    icon: Info,
    tone: 'information',
    keywords: ['版本', 'about'],
  },
  account: {
    description: '资料、安全与偏好',
    icon: UserRound,
    tone: 'action',
    keywords: ['个人', '账户', 'profile'],
  },
}

const PRIORITY = [
  'ai-hub',
  'settings.users',
  'settings.roles',
  'settings.permissions',
  'platform.general',
  'platform.security',
  'platform.audit',
  'platform.tasks',
  'platform.health',
  'platform.schedule',
  'platform.about',
  'account',
]

export function buildHomeLinks(user: AuthUser | null): HomeLink[] {
  const leaves = buildNavigationLeaves(user, { dev: false })
  return leaves
    .map((leaf) => {
      const meta = META[leaf.id] ?? {
        description: leaf.moduleLabel,
        icon: Settings,
        tone: 'information' as const,
      }
      return {
        ...leaf,
        description: meta.description,
        displayIcon: meta.icon,
        tone: meta.tone,
        keywords: [
          leaf.label,
          leaf.moduleLabel,
          ...(meta.keywords ?? []),
          leaf.to,
        ],
      }
    })
    .sort((left, right) => {
      const leftIndex = PRIORITY.indexOf(left.id)
      const rightIndex = PRIORITY.indexOf(right.id)
      return (
        (leftIndex === -1 ? PRIORITY.length : leftIndex) -
        (rightIndex === -1 ? PRIORITY.length : rightIndex)
      )
    })
}
