import type { LucideIcon } from 'lucide-react'
import type { CSSProperties } from 'react'

export type IconSize = 'sm' | 'md' | 'lg'

const sizes: Record<IconSize, number> = { sm: 16, md: 18, lg: 22 }

export type IconProps = {
  icon: LucideIcon
  size?: IconSize | number
  label?: string
  className?: string
  style?: CSSProperties
  strokeWidth?: number
}

export function Icon({
  icon: Glyph,
  size = 'md',
  label,
  className,
  style,
  strokeWidth = 1.8,
}: IconProps) {
  const pixels = typeof size === 'number' ? size : sizes[size]
  return (
    <Glyph
      aria-hidden={label ? undefined : true}
      aria-label={label}
      role={label ? 'img' : undefined}
      size={pixels}
      strokeWidth={strokeWidth}
      className={className}
      style={style}
      focusable="false"
    />
  )
}
