import type { HTMLAttributes, ReactNode } from 'react'

import styles from './surface.module.css'

export type SurfaceTone = 'content' | 'muted' | 'plain'

export type SurfaceProps = HTMLAttributes<HTMLDivElement> & {
  tone?: SurfaceTone
  children: ReactNode
}

export function Surface({
  tone = 'content',
  className,
  children,
  ...props
}: SurfaceProps) {
  return (
    <div
      {...props}
      className={[styles.surface, styles[tone], className]
        .filter(Boolean)
        .join(' ')}
      data-tone={tone}
    >
      {children}
    </div>
  )
}
