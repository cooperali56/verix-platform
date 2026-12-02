import { useTranslation } from 'react-i18next'
import { AlertCircle, Inbox, LoaderCircle } from 'lucide-react'
import type { ReactNode } from 'react'

import { Alert, AlertDescription, AlertTitle } from './alert'
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from './empty'
import { Skeleton } from './skeleton'

export function LoadingState({ label }: { label?: string }) {
  const { t } = useTranslation()
  return (
    <div role="status" className="grid gap-3 rounded-lg border p-5">
      <p className="flex items-center gap-2 text-sm font-medium">
        <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
        {label ?? t('loading')}
      </p>
      <div aria-hidden="true" className="grid max-w-sm gap-2">
        <Skeleton className="h-3 w-4/5" />
        <Skeleton className="h-3 w-3/5" />
      </div>
    </div>
  )
}

export function EmptyState({
  title,
  description,
  children,
}: {
  title?: string
  description?: string
  children?: ReactNode
}) {
  const { t } = useTranslation()
  return (
    <Empty className="border">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <Inbox aria-hidden="true" />
        </EmptyMedia>
        <EmptyTitle>{title ?? t('emptyTitle')}</EmptyTitle>
        <EmptyDescription>
          {description ?? t('emptyDescription')}
        </EmptyDescription>
      </EmptyHeader>
      {children}
    </Empty>
  )
}

export function ErrorState({
  title,
  children,
}: {
  title?: string
  children: ReactNode
}) {
  const { t } = useTranslation()
  return (
    <Alert variant="destructive" role="alert">
      <AlertCircle aria-hidden="true" />
      <AlertTitle>{title ?? t('errorTitle')}</AlertTitle>
      <AlertDescription>{children}</AlertDescription>
    </Alert>
  )
}
