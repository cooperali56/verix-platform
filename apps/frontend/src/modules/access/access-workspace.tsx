import type { ReactNode } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'

import {
  SegmentedControl,
  StatusPage,
  type SegmentedOption,
} from '@/design-system'
import { hasPermission, useAuth } from '@/modules/auth'

import styles from './access-workspace.module.css'

export type AccessTab = 'users' | 'roles' | 'permissions'

const ACCESS_TABS: readonly {
  value: AccessTab
  label: string
  to: string
  permission: string
}[] = [
  {
    value: 'users',
    label: '用户管理',
    to: '/app/settings/users',
    permission: 'user:read',
  },
  {
    value: 'roles',
    label: '角色管理',
    to: '/app/settings/roles',
    permission: 'role:read',
  },
  {
    value: 'permissions',
    label: '权限目录',
    to: '/app/settings/permissions',
    permission: 'permission:read',
  },
]

export function AccessIndexRedirect() {
  const { state } = useAuth()
  const user = state.status === 'authenticated' ? state.user : null
  const firstAllowed = ACCESS_TABS.find((tab) =>
    hasPermission(user, tab.permission),
  )

  if (!firstAllowed) {
    return <StatusPage code={403} />
  }

  return <Navigate to={firstAllowed.to} replace />
}

export type AccessWorkspaceProps = {
  activeTab: AccessTab
  actions?: ReactNode
  children: ReactNode
}

export function AccessWorkspace({
  activeTab,
  actions,
  children,
}: AccessWorkspaceProps) {
  const navigate = useNavigate()
  const { state } = useAuth()
  const user = state.status === 'authenticated' ? state.user : null

  const visibleTabs: SegmentedOption<AccessTab>[] = ACCESS_TABS.filter((tab) =>
    hasPermission(user, tab.permission),
  ).map((tab) => ({
    value: tab.value,
    label: tab.label,
  }))

  function handleTabChange(next: AccessTab) {
    const target = ACCESS_TABS.find((tab) => tab.value === next)
    if (target) navigate(target.to)
  }

  return (
    <div className={styles.page}>
      <header className={styles.pageHead}>
        <div className={styles.headLeft}>
          <h1 className={styles.pageTitle}>用户与权限</h1>
          {visibleTabs.length > 1 ? (
            <SegmentedControl
              options={visibleTabs}
              value={activeTab}
              onChange={handleTabChange}
              ariaLabel="用户与权限模块切换"
            />
          ) : null}
        </div>
        {actions ? <div className={styles.headRight}>{actions}</div> : null}
      </header>

      {children}
    </div>
  )
}
