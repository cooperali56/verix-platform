import { Navigate, useLocation } from 'react-router-dom'
import type { ReactNode } from 'react'

import { ErrorState, Spinner } from '@/design-system'

import { useAuth } from './auth-provider'
import styles from './guard.module.css'

export type RequireAuthProps = {
  children: ReactNode
  redirectTo?: string
}

export function RequireAuth({
  children,
  redirectTo = '/login',
}: RequireAuthProps) {
  const { state, retry } = useAuth()
  const location = useLocation()

  if (state.status === 'unknown') {
    return (
      <div className={styles.pending}>
        <Spinner size="md" label="正在确认登录状态" showLabel />
      </div>
    )
  }

  if (state.status === 'anonymous') {
    return (
      <Navigate
        to={redirectTo}
        replace
        state={{
          from: `${location.pathname}${location.search}`,
          expired: state.expired,
        }}
      />
    )
  }

  if (state.status === 'error') {
    return (
      <div className={styles.error}>
        <ErrorState
          title="无法确认登录状态"
          description={state.message}
          requestId={state.requestId}
          onRetry={() => void retry()}
        />
      </div>
    )
  }

  return <>{children}</>
}
