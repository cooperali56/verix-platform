import { useQuery, useQueryClient } from '@tanstack/react-query'
import { CheckCircle2, CircleAlert } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import { apiErrorMessage } from '@/api/errors'
import { subscribeToEvents } from '@/api/events'
import { Button } from '@/components/ui/button'
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/feedback'

import { healthDependencies, healthQuery, isHeartbeat } from './health'

export function SystemHealth() {
  const { t } = useTranslation(['system', 'common'])
  const client = useQueryClient()
  const query = useQuery(healthQuery)
  const [stream, setStream] = useState<
    'connecting' | 'connected' | 'reconnecting'
  >('connecting')

  useEffect(() => {
    let connected = false
    return subscribeToEvents('/system/events', {
      onMessage: (data) => {
        if (!isHeartbeat(data) || connected) return
        connected = true
        setStream('connected')
        void client.invalidateQueries(
          { queryKey: healthQuery.queryKey },
          { cancelRefetch: false },
        )
      },
      onDisconnect: () => {
        if (connected) {
          connected = false
          void client.invalidateQueries(
            { queryKey: healthQuery.queryKey },
            { cancelRefetch: false },
          )
        }
        setStream('reconnecting')
      },
    })
  }, [client])

  async function refresh() {
    const result = await query.refetch()
    if (result.isError)
      toast.error(t(apiErrorMessage(result.error), { ns: 'common' }))
    else if (result.data?.status === 'ready') toast.success(t('updated'))
  }

  return (
    <section
      className="page-section page-card rounded-lg border bg-card"
      aria-labelledby="system-health"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="section-title" id="system-health">
          {t('title')}
        </h2>
        <Button
          variant="outline"
          size="sm"
          className="disabled:opacity-100"
          disabled={query.isFetching}
          onClick={() => void refresh()}
        >
          {t('refresh')}
        </Button>
      </div>
      <p role="status" className="text-sm text-muted-foreground">
        {t(stream)}
      </p>
      {query.isPending ? (
        <LoadingState label={t('loading')} />
      ) : query.isError ? (
        <ErrorState>
          {t(apiErrorMessage(query.error), { ns: 'common' })}
        </ErrorState>
      ) : query.data ? (
        <>
          <p role="status" className="text-sm font-semibold">
            {t(query.data.status)}
          </p>
          <ul className="flex flex-wrap gap-x-5 gap-y-2">
            {healthDependencies.map((dependency) => {
              const healthy = query.data.dependencies[dependency]
              const Icon = healthy ? CheckCircle2 : CircleAlert
              return (
                <li
                  className="flex items-center gap-2 text-sm"
                  key={dependency}
                >
                  <Icon
                    aria-hidden="true"
                    className={
                      healthy
                        ? 'size-4 text-success'
                        : 'size-4 text-destructive'
                    }
                  />
                  {t(dependency)} · {t(healthy ? 'healthy' : 'offline')}
                </li>
              )
            })}
          </ul>
        </>
      ) : (
        <EmptyState />
      )}
    </section>
  )
}

export function SystemMonitoringPage() {
  const { t } = useTranslation('workbench')
  return (
    <div className="page page-layout-dashboard">
      <h1 className="page-title">{t('systemMonitoring')}</h1>
      <SystemHealth />
    </div>
  )
}
