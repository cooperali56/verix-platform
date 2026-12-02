import {
  CheckCircle2,
  Circle,
  CircleAlert,
  Clock,
  LoaderCircle,
  XCircle,
} from 'lucide-react'
import { useTranslation } from 'react-i18next'

import { apiErrorMessage } from '@/api/errors'
import { ErrorState } from '@/components/ui/feedback'
import labels from '@/i18n/tasks/en-US.json'
import { cn } from '@/lib/utils'

import type { TaskStatus } from './api'

export function useTaskLabel() {
  const { t } = useTranslation('tasks')
  return (value: string) =>
    Object.hasOwn(labels, value)
      ? t(value as keyof typeof labels, { keySeparator: false })
      : value
}

export function useTaskDate() {
  const { t, i18n } = useTranslation('tasks')
  const format = new Intl.DateTimeFormat(i18n.resolvedLanguage, {
    dateStyle: 'medium',
    timeStyle: 'short',
  })
  return (value?: string | null) =>
    value ? format.format(new Date(value)) : t('missing')
}

const stateStyle = {
  queued: [Clock, 'text-muted-foreground'],
  running: [LoaderCircle, 'text-info'],
  cancel_requested: [CircleAlert, 'text-warning'],
  succeeded: [CheckCircle2, 'text-success'],
  failed: [XCircle, 'text-destructive'],
  cancelled: [XCircle, 'text-muted-foreground'],
  timed_out: [Clock, 'text-destructive'],
} as const

export function TaskState({ value }: { value: TaskStatus }) {
  const { t } = useTranslation('tasks')
  const [Icon, tone] = stateStyle[value] ?? [Circle, 'text-muted-foreground']
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-xs font-medium',
        tone,
      )}
    >
      <Icon className="size-3.5" aria-hidden="true" />
      {t(value)}
    </span>
  )
}

export function TaskProgress({ value }: { value: number }) {
  const { t, i18n } = useTranslation('tasks')
  const percentage = new Intl.NumberFormat(i18n.resolvedLanguage, {
    style: 'percent',
  }).format(value / 100)
  return (
    <div className="flex min-w-24 items-center gap-2">
      <progress
        className="h-1.5 w-16 overflow-hidden rounded-full bg-muted text-primary [accent-color:var(--primary)] [&::-moz-progress-bar]:bg-primary [&::-webkit-progress-bar]:bg-muted [&::-webkit-progress-value]:bg-primary"
        value={value}
        max={100}
        aria-label={t('progress')}
      />
      <span className="font-mono text-xs tabular-nums" aria-hidden="true">
        {percentage}
      </span>
    </div>
  )
}

export function TaskError({ error }: { error: unknown }) {
  const { t } = useTranslation('common')
  return <ErrorState>{t(apiErrorMessage(error))}</ErrorState>
}
