import type { HTMLAttributes, ReactNode } from 'react'

import styles from './surface.module.css'

export type SurfaceVariant = 'default' | 'subtle' | 'ink' | 'open'

export type SurfaceProps = HTMLAttributes<HTMLDivElement> & {
  variant?: SurfaceVariant
  children: ReactNode
}

export function Surface({
  variant = 'default',
  className,
  children,
  ...props
}: SurfaceProps) {
  return (
    <div
      className={[styles.surface, styles[variant], className]
        .filter(Boolean)
        .join(' ')}
      {...props}
    >
      {children}
    </div>
  )
}
