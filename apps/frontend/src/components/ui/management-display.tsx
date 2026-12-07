import type { ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'

import { cn } from '@/lib/utils'

const tones = {
  neutral: 'bg-muted text-muted-foreground',
  success: 'bg-success/10 text-success',
  warning: 'bg-warning/10 text-warning',
  destructive: 'bg-destructive/10 text-destructive',
}

type Tone = keyof typeof tones

export function StatusLabel({
  tone = 'neutral',
  children,
}: {
  tone?: Tone
  children: ReactNode
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold',
        tones[tone],
      )}
    >
      <span
        aria-hidden="true"
        className="size-1.5 shrink-0 rounded-full bg-current"
      />
      {children}
    </span>
  )
}

export function ManagementCard({ children }: { children: ReactNode }) {
  return (
    <div className="page-card min-w-0 rounded-lg border bg-card">
      {children}
    </div>
  )
}

export function MetricCard({
  label,
  value,
  icon: Icon,
  tone = 'neutral',
}: {
  label: ReactNode
  value: ReactNode
  icon: LucideIcon
  tone?: Tone
}) {
  return (
    <ManagementCard>
      <dl className="grid min-w-0 gap-2">
        <dt className="flex items-center justify-between gap-2 text-sm font-medium text-muted-foreground">
          {label}
          <span
            className={cn(
              'grid size-8 shrink-0 place-items-center rounded-md',
              tones[tone],
            )}
          >
            <Icon aria-hidden="true" className="size-4" />
          </span>
        </dt>
        <dd className="text-3xl leading-none font-semibold tabular-nums">
          {value}
        </dd>
      </dl>
    </ManagementCard>
  )
}

export function ManagementFilterBar({
  label,
  children,
  actions,
}: {
  label: string
  children: ReactNode
  actions?: ReactNode
}) {
  return (
    <div
      role="group"
      aria-label={label}
      className="flex min-w-0 flex-wrap items-end gap-(--layout-gap)"
    >
      {children}
      {actions && <div className="ms-auto flex flex-wrap gap-2">{actions}</div>}
    </div>
  )
}
