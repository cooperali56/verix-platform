import { ShieldX } from 'lucide-react'
import type { ReactNode } from 'react'

import { EmptyState, Spinner } from '@/design-system'

import { useAuth } from './auth-provider'
import { hasPermission } from './permissions'
import styles from './permission-guard.module.css'

export type RequirePermissionProps = {
  permission: string
  children: ReactNode
}

export function RequirePermission({
  permission,
  children,
}: RequirePermissionProps) {
  const { state } = useAuth()

  if (state.status === 'unknown') {
    return (
      <div className={styles.pending}>
        <Spinner size="md" label="正在确认访问权限" showLabel />
      </div>
    )
  }

  if (
    state.status !== 'authenticated' ||
    !hasPermission(state.user, permission)
  ) {
    return (
      <div className={styles.denied}>
        <EmptyState
          icon={ShieldX}
          title="没有访问权限"
          description="当前账号缺少访问此页面所需的权限。请联系管理员调整角色。"
        />
      </div>
    )
  }

  return <>{children}</>
}
