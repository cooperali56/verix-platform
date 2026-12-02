export function VerixMark({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      aria-hidden="true"
      viewBox="0 0 100 100"
      preserveAspectRatio="none"
    >
      <polygon points="0,0 33,0 54,49 46,49 28,10 13,10 44,90 56,90 86,10 64,10 68,0 100,0 62,100 38,100" />
    </svg>
  )
}
