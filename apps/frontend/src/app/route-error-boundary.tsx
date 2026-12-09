import { isRouteErrorResponse, useRouteError } from 'react-router-dom'

import { Button, Link, StatusPage } from '@/design-system'

import styles from './error-boundary.module.css'

export function RouteErrorBoundary() {
  const error = useRouteError()
  const status = isRouteErrorResponse(error) ? error.status : 500
  const title =
    status === 404
      ? '页面不存在'
      : status >= 500
        ? '服务暂时不可用'
        : '页面加载失败'
  const description =
    status === 404
      ? '请求的页面地址不存在，或已被移动。'
      : status >= 500
        ? `服务返回 ${status}。请稍后重试；持续失败时可返回基座。`
        : `页面请求返回 ${status}。`

  return (
    <div className={styles.page}>
      <StatusPage
        code={status === 404 ? 404 : status >= 500 ? 500 : 403}
        title={title}
        description={description}
        action={
          status >= 500 || status === 404 ? (
            <Button type="button" onClick={() => window.location.reload()}>
              重新加载
            </Button>
          ) : (
            <Link href="/app">返回工作空间</Link>
          )
        }
      />
    </div>
  )
}
