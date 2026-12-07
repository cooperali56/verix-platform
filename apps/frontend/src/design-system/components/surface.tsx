import type { HTMLAttributes, ReactNode } from 'react'

import styles from './surface.module.css'

export type SurfaceVariant =
  'standard' | 'feature' | 'subtle' | 'open' | 'elevated'

export type SurfaceProps = HTMLAttributes<HTMLDivElement> & {
  variant?: SurfaceVariant
  children: ReactNode
}

export function Surface({
  variant = 'standard',
  className,
  children,
  ...props
}: SurfaceProps) {
  return (
    <div
      {...props}
      className={[styles.surface, styles[variant], className]
        .filter(Boolean)
        .join(' ')}
      data-variant={variant}
    >
      {children}
    </div>
  )
}
