import { SearchX, ServerCrash, ShieldX, WifiOff } from 'lucide-react'
import type { ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'

import styles from './status-page.module.css'

export type StatusPageCode = 403 | 404 | 500 | 'offline'

const ICONS: Record<StatusPageCode, LucideIcon> = {
  403: ShieldX,
  404: SearchX,
  500: ServerCrash,
  offline: WifiOff,
}

const DEFAULT_TITLES: Record<StatusPageCode, string> = {
  403: '没有访问权限',
  404: '页面不存在',
  500: '服务暂时不可用',
  offline: '网络已断开',
}

export function StatusPage({
  code,
  title,
  description,
  action,
}: {
  code: StatusPageCode
  title?: string
  description: string
  action?: ReactNode
}) {
  const Icon = ICONS[code]
  return (
    <section className={styles.page} role="alert">
      <span className={styles.icon} data-code={code}>
        <Icon size={28} aria-hidden="true" />
      </span>
      <p className={styles.code}>{code === 'offline' ? 'OFFLINE' : code}</p>
      <h1>{title ?? DEFAULT_TITLES[code]}</h1>
      <p className={styles.description}>{description}</p>
      {action ? <div className={styles.action}>{action}</div> : null}
    </section>
  )
}
