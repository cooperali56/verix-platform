import styles from './skeleton.module.css'

export function Skeleton({
  width,
  height = 16,
  lines = 1,
  className,
}: {
  width?: number | string
  height?: number | string
  lines?: number
  className?: string
}) {
  if (lines > 1) {
    return (
      <div
        className={[styles.stack, className].filter(Boolean).join(' ')}
        aria-hidden="true"
      >
        {Array.from({ length: lines }, (_, index) => (
          <span
            key={index}
            className={styles.block}
            style={{
              width: index === lines - 1 ? '68%' : '100%',
              height: typeof height === 'number' ? `${height}px` : height,
            }}
          />
        ))}
      </div>
    )
  }

  return (
    <span
      aria-hidden="true"
      className={[styles.block, className].filter(Boolean).join(' ')}
      style={{
        width: typeof width === 'number' ? `${width}px` : width,
        height: typeof height === 'number' ? `${height}px` : height,
      }}
    />
  )
}
