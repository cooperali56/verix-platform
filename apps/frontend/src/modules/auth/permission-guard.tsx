import type { ReactNode } from 'react'

import { Link, Spinner, StatusPage } from '@/design-system'

import { useAuth } from './auth-provider'
import { hasPermission } from './permissions'
import styles from './permission-guard.module.css'

export type RequirePermissionProps = {
  /** Require one specific permission. */
  permission?: string
  /** Require at least one of these permissions. */
  permissions?: string[]
  children: ReactNode
}

export function RequirePermission({
  permission,
  permissions,
  children,
}: RequirePermissionProps) {
  const { state } = useAuth()
  const user = state.status === 'authenticated' ? state.user : null
  const allowed = permissions?.length
    ? permissions.some((item) => hasPermission(user, item))
    : permission
      ? hasPermission(user, permission)
      : false

  if (state.status === 'unknown') {
    return (
      <div className={styles.pending}>
        <Spinner size="md" label="正在确认访问权限" showLabel />
      </div>
    )
  }

  if (state.status !== 'authenticated' || !allowed) {
    return (
      <div className={styles.denied}>
        <StatusPage
          code={403}
          description="当前账号缺少访问此页面所需的权限。请联系管理员调整角色。"
          action={<Link href="/app">返回工作空间</Link>}
        />
      </div>
    )
  }

  return <>{children}</>
}
