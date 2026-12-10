import type { ReactNode } from 'react'

import styles from './status-page.module.css'

const TITLES: Record<403 | 404 | 500, string> = {
  403: '没有访问权限',
  404: '页面不存在',
  500: '服务暂时不可用',
}

export function StatusPage({
  code,
  title,
  description,
  action,
}: {
  code: 403 | 404 | 500
  title?: string
  description?: string
  action?: ReactNode
}) {
  return (
    <div className={styles.wrap}>
      <div className={styles.card}>
        <span className={styles.code}>{code}</span>
        <h1 className={styles.title}>{title ?? TITLES[code]}</h1>
        {description ? <p className={styles.desc}>{description}</p> : null}
        {action ? <div className={styles.action}>{action}</div> : null}
      </div>
    </div>
  )
}
