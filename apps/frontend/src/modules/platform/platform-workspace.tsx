import type { ReactNode } from 'react'
import { NavLink, Navigate } from 'react-router-dom'

import { StatusPage } from '@/design-system'
import { hasPermission, useAuth } from '@/modules/auth'

import styles from './platform-workspace.module.css'

export type PlatformTab =
  'health' | 'general' | 'security' | 'audit' | 'tasks' | 'schedule' | 'about'

type TabSpec = {
  id: PlatformTab
  label: string
  to: string
  permission?: string
  dotClass: string
}

const PLATFORM_TABS: readonly TabSpec[] = [
  {
    id: 'health',
    label: '运行状态',
    to: '/app/platform/health',
    permission: 'system:read',
    dotClass: styles.dotViridian ?? '',
  },
  {
    id: 'general',
    label: '系统参数',
    to: '/app/platform/general',
    permission: 'config:read',
    dotClass: styles.dotCobalt ?? '',
  },
  {
    id: 'security',
    label: '认证与安全',
    to: '/app/platform/security',
    permission: 'config:read',
    dotClass: styles.dotVermilion ?? '',
  },
  {
    id: 'audit',
    label: '审计日志',
    to: '/app/platform/audit',
    permission: 'audit:read',
    dotClass: styles.dotMarigold ?? '',
  },
  {
    id: 'tasks',
    label: '后台任务',
    to: '/app/platform/tasks',
    permission: 'task:read',
    dotClass: styles.dotBerry ?? '',
  },
  {
    id: 'schedule',
    label: '调度管理',
    to: '/app/platform/schedule',
    permission: 'task:read',
    dotClass: styles.dotCobalt ?? '',
  },
  {
    id: 'about',
    label: '关于',
    to: '/app/platform/about',
    permission: 'system:read',
    dotClass: styles.dotNeutral ?? '',
  },
]

export function PlatformIndexRedirect() {
  const { state } = useAuth()
  const user = state.status === 'authenticated' ? state.user : null
  const firstAllowed = PLATFORM_TABS.find(
    (tab) => !tab.permission || hasPermission(user, tab.permission),
  )

  if (!firstAllowed) {
    return <StatusPage code={403} />
  }

  return <Navigate to={firstAllowed.to} replace />
}

export function PlatformWorkspace({
  actions,
  children,
}: {
  actions?: ReactNode
  children: ReactNode
}) {
  const { state } = useAuth()
  const user = state.status === 'authenticated' ? state.user : null

  const visibleTabs = PLATFORM_TABS.filter(
    (tab) => !tab.permission || hasPermission(user, tab.permission),
  )

  return (
    <div className={styles.page}>
      <header className={styles.pageHead}>
        <h1 className={styles.pageTitle}>系统设置</h1>
        {actions ? <div className={styles.headActions}>{actions}</div> : null}
      </header>

      <nav className={styles.tabsBar} aria-label="系统设置子页面">
        {visibleTabs.map((tab) => (
          <NavLink
            key={tab.id}
            to={tab.to}
            className={({ isActive }) =>
              [styles.tabLink, isActive ? styles.tabActive : '']
                .filter(Boolean)
                .join(' ')
            }
          >
            <span
              className={`${styles.dot} ${tab.dotClass}`}
              aria-hidden="true"
            />
            <span>{tab.label}</span>
          </NavLink>
        ))}
      </nav>

      {children}
    </div>
  )
}
