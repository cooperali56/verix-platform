import { useQuery } from '@tanstack/react-query'
import { CheckCircle2, CircleAlert, Radio, RefreshCw } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import { LoadingState } from '@/components/ui/feedback'
import { cn } from '@/lib/utils'

import { getServices } from './api'
import { TaskError } from './presentation'

const services = ['worker', 'beat', 'broker', 'redis'] as const

export function ServiceOverview({ connected }: { connected: boolean }) {
  const { t } = useTranslation('tasks')
  const query = useQuery({
    queryKey: ['tasks', 'services'],
    queryFn: ({ signal }) => getServices(signal),
    refetchInterval: 10_000,
  })
  const ConnectionIcon = connected ? Radio : RefreshCw
  return (
    <section
      className="grid min-w-0 gap-3 rounded-lg border bg-card p-4"
      aria-labelledby="task-services"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="task-services" className="font-semibold">
          {t('serviceStatus')}
        </h2>
        <span
          role="status"
          className={cn(
            'inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-xs',
            connected ? 'text-success' : 'text-muted-foreground',
          )}
        >
          <ConnectionIcon className="size-3.5" aria-hidden="true" />
          {t(connected ? 'connected' : 'reconnecting')}
        </span>
      </div>
      {query.isPending ? (
        <LoadingState />
      ) : query.isError ? (
        <TaskError error={query.error} />
      ) : (
        <>
          <dl className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
            {services.map((service) => {
              const ready = query.data[service]
              const Icon = ready ? CheckCircle2 : CircleAlert
              return (
                <div
                  className="flex min-w-0 flex-wrap items-center justify-between gap-x-2 rounded-md border px-3 py-2 text-sm"
                  key={service}
                >
                  <dt className="font-medium">{t(service)}</dt>
                  <dd
                    className={cn(
                      'inline-flex items-center gap-1.5 text-xs',
                      ready ? 'text-success' : 'text-destructive',
                    )}
                  >
                    <Icon className="size-3.5" aria-hidden="true" />
                    {t(ready ? 'available' : 'unavailable')}
                  </dd>
                </div>
              )
            })}
          </dl>
          <dl className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
            <dt className="text-muted-foreground">{t('queues')}</dt>
            {query.data.queues.map((queue) => (
              <dd key={queue.name} className="flex items-center gap-1.5">
                <code>{queue.name}</code>
                <span className="text-muted-foreground">
                  {t('pending', { count: queue.pending })}
                </span>
              </dd>
            ))}
          </dl>
        </>
      )}
    </section>
  )
}
