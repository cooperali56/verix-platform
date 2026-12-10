import { Link as RouterLink } from 'react-router-dom'
import type { ReactNode } from 'react'

import styles from './link.module.css'

export function Link({
  href,
  children,
  className,
}: {
  href: string
  children: ReactNode
  className?: string
}) {
  return (
    <RouterLink
      to={href}
      className={[styles.link, className].filter(Boolean).join(' ')}
    >
      {children}
    </RouterLink>
  )
}
