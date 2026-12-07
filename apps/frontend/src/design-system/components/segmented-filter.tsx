import styles from './segmented-filter.module.css'

export type SegmentedFilterOption<T extends string> = {
  value: T
  label: string
}

export type SegmentedFilterProps<T extends string> = {
  label: string
  value: T
  options: SegmentedFilterOption<T>[]
  onChange: (value: T) => void
  className?: string
}

export function SegmentedFilter<T extends string>({
  label,
  value,
  options,
  onChange,
  className,
}: SegmentedFilterProps<T>) {
  return (
    <div
      className={[styles.filter, className].filter(Boolean).join(' ')}
      role="group"
      aria-label={label}
    >
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          className={styles.option}
          aria-pressed={value === option.value}
          onClick={() => onChange(option.value)}
        >
          {option.label}
        </button>
      ))}
    </div>
  )
}
