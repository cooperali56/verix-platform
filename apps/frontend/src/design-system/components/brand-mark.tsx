import styles from './brand-mark.module.css'

export type BrandMarkSize = 'sm' | 'md' | 'lg'

export type BrandMarkProps = {
  size?: BrandMarkSize
  /** Provide when the mark stands alone; omit when the VERIX wordmark is adjacent. */
  label?: string
  className?: string
}

/**
 * VERIX brand mark. The repository has no official SVG asset yet, so this
 * reuses the "V" glyph already established by the auth layout instead of
 * inventing or replacing the brand identity.
 */
export function BrandMark({ size = 'md', label, className }: BrandMarkProps) {
  return (
    <span
      className={[styles.mark, className].filter(Boolean).join(' ')}
      data-size={size}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      <span aria-hidden="true">V</span>
    </span>
  )
}
