import type { CSSProperties } from 'react'

import styles from './skeleton.module.css'

export type SkeletonVariant = 'text' | 'circle' | 'rect'

export type SkeletonProps = {
  variant?: SkeletonVariant
  width?: CSSProperties['width']
  height?: CSSProperties['height']
  lines?: number
  className?: string
}

export function Skeleton({
  variant = 'text',
  width,
  height,
  lines = 1,
  className,
}: SkeletonProps) {
  const style: CSSProperties = { width, height }

  if (variant === 'text' && lines > 1) {
    return (
      <span
        className={[styles.stack, className].filter(Boolean).join(' ')}
        aria-hidden="true"
      >
        {Array.from({ length: lines }, (_, index) => (
          <span
            key={index}
            className={styles.skeleton}
            data-variant="text"
            style={{ width: index === lines - 1 ? '62%' : width, height }}
          />
        ))}
      </span>
    )
  }

  return (
    <span
      className={[styles.skeleton, className].filter(Boolean).join(' ')}
      data-variant={variant}
      style={style}
      aria-hidden="true"
    />
  )
}
