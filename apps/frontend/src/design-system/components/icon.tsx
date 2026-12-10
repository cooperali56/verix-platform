import type { LucideIcon } from 'lucide-react'

export type IconSize = 'xs' | 'sm' | 'md' | 'lg'

const PIXELS: Record<IconSize, number> = {
  xs: 13,
  sm: 15,
  md: 18,
  lg: 22,
}

export function Icon({
  icon: Lucide,
  size = 'md',
  className,
}: {
  icon: LucideIcon
  size?: IconSize
  className?: string
}) {
  return (
    <Lucide
      size={PIXELS[size]}
      strokeWidth={1.9}
      className={className}
      aria-hidden="true"
    />
  )
}
