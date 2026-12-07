import styles from './spinner.module.css'

export type SpinnerSize = 'sm' | 'md' | 'lg'

const sizes: Record<SpinnerSize, number> = { sm: 16, md: 20, lg: 24 }

export type SpinnerProps = {
  size?: SpinnerSize | number
  label?: string
  showLabel?: boolean
  className?: string
}

export function Spinner({
  size = 'md',
  label,
  showLabel = false,
  className,
}: SpinnerProps) {
  const pixels = typeof size === 'number' ? size : sizes[size]
  return (
    <span
      className={[styles.spinner, className].filter(Boolean).join(' ')}
      role={label ? 'status' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      <svg
        className={styles.ring}
        width={pixels}
        height={pixels}
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
        focusable="false"
      >
        <circle
          cx="12"
          cy="12"
          r="9"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeDasharray="42 18"
        />
      </svg>
      {showLabel ? <span className={styles.label}>{label}</span> : null}
    </span>
  )
}
