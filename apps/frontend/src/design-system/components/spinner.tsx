import styles from './spinner.module.css'

export function Spinner({
  size = 'md',
  label = '加载中',
  showLabel = false,
}: {
  size?: 'sm' | 'md' | 'lg'
  label?: string
  showLabel?: boolean
}) {
  return (
    <span className={styles.wrap} role="status" aria-label={label}>
      <span
        className={[styles.ring, styles[size]].join(' ')}
        aria-hidden="true"
      />
      {showLabel ? <span className={styles.label}>{label}</span> : null}
    </span>
  )
}
