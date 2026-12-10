import styles from './brand-mark.module.css'

export function BrandMark({
  showWordmark = true,
  label = 'VERIX',
  inverted = false,
}: {
  showWordmark?: boolean
  label?: string
  inverted?: boolean
}) {
  return (
    <span
      className={[styles.brand, inverted ? styles.inverted : '']
        .filter(Boolean)
        .join(' ')}
    >
      <span className={styles.emblem} aria-hidden="true">
        <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
          <path
            d="M2.5 3.5L8 13L13.5 3.5"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M5.8 3.5L8 7.5L10.2 3.5"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
            opacity="0.55"
          />
        </svg>
      </span>
      {showWordmark ? <span className={styles.wordmark}>{label}</span> : null}
    </span>
  )
}
