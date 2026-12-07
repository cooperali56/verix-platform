import { ExternalLink } from 'lucide-react'
import type { AnchorHTMLAttributes, ReactNode } from 'react'

import { Icon } from './icon'
import styles from './link.module.css'

export type LinkVariant = 'inline' | 'standalone'

export type LinkProps = AnchorHTMLAttributes<HTMLAnchorElement> & {
  variant?: LinkVariant
  external?: boolean
  children: ReactNode
}

export function Link({
  variant = 'inline',
  external = false,
  children,
  className,
  target,
  rel,
  ...props
}: LinkProps) {
  const externalProps = external
    ? {
        target: target ?? '_blank',
        rel: rel ?? 'noreferrer noopener',
      }
    : { target, rel }

  return (
    <a
      {...props}
      {...externalProps}
      className={[styles.link, styles[variant], className]
        .filter(Boolean)
        .join(' ')}
    >
      {children}
      {external ? <Icon icon={ExternalLink} size="sm" /> : null}
    </a>
  )
}
