import type { ReactNode } from 'react'

import { VerixMark } from '@/components/ui/verix-mark'

import './platform-management.css'

export function PlatformManagementLayout({
  title,
  navigation,
  toolbar,
  description,
  actions,
  children,
  headingLevel = 1,
}: {
  title: ReactNode
  navigation?: ReactNode
  toolbar?: ReactNode
  description?: ReactNode
  actions?: ReactNode
  children: ReactNode
  headingLevel?: 1 | 2
}) {
  const Heading = headingLevel === 1 ? 'h1' : 'h2'
  return (
    <div className="platform-management-surface">
      {navigation && (
        <div className="platform-management-navigation">{navigation}</div>
      )}
      <div className="platform-management-workspace">
        <header className="platform-management-hero">
          <div className="platform-management-hero-art" aria-hidden="true">
            <span />
            <span />
            <span />
            <VerixMark />
          </div>
          <div className="relative min-w-0">
            <Heading className="platform-management-title">{title}</Heading>
            {description && (
              <p className="mt-2 text-sm text-(--orbit-hero-muted)">
                {description}
              </p>
            )}
          </div>
          {actions && (
            <div className="relative flex flex-wrap gap-2">{actions}</div>
          )}
        </header>
        {toolbar && (
          <div className="platform-management-toolbar">{toolbar}</div>
        )}
        <div className="platform-management-content">{children}</div>
      </div>
    </div>
  )
}
