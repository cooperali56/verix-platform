import { isRouteErrorResponse, useRouteError } from 'react-router-dom'

import { ErrorState, Link } from '@/design-system'

import styles from './error-boundary.module.css'

export function RouteErrorBoundary() {
  const error = useRouteError()
  const description = isRouteErrorResponse(error)
    ? `页面请求返回 ${error.status}。`
    : '页面未能正常加载。'

  return (
    <div className={styles.page}>
      <ErrorState
        title="页面加载失败"
        description={description}
        action={<Link href="/">返回基座</Link>}
      />
    </div>
  )
}
