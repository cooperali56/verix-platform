import { useId, type ReactNode } from 'react'

import styles from './tooltip.module.css'

export function Tooltip({
  label,
  children,
  side = 'top',
}: {
  label: string
  children: ReactNode
  side?: 'top' | 'bottom'
}) {
  const id = useId()
  return (
    <span className={styles.root}>
      <span aria-describedby={id}>{children}</span>
      <span id={id} role="tooltip" className={styles.tip} data-side={side}>
        {label}
      </span>
    </span>
  )
}
