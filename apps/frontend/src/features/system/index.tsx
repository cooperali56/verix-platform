import { useQuery, useQueryClient } from '@tanstack/react-query'
import { CheckCircle2, CircleAlert } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import { apiClient } from '@/api/client'
import type { components } from '@/api/generated/schema'
import { apiErrorMessage } from '@/api/errors'
import { subscribeToEvents } from '@/api/events'
import { Button } from '@/components/ui/button'
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/feedback'

import { healthDependencies, healthQuery, isHeartbeat } from './health'

export function SystemHealth({ variant }: { variant?: 'topology' }) {
  const { t } = useTranslation(['system', 'common'])
  const client = useQueryClient()
  const query = useQuery(healthQuery)
  const dependencies = query.data?.dependencies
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
      className="page-card rounded-lg border bg-card"
      aria-labelledby="system-health"
      data-health-view={variant}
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
      <p
        role="status"
        className="orbit-health-stream text-sm text-muted-foreground"
      >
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
          <p
            role="status"
            className="orbit-health-status text-sm font-semibold"
          >
            {t(query.data.status)}
          </p>
          {variant === 'topology' && dependencies && (
            <>
              <div className="orbit-health-summary">
                <span>
                  {t('dependencySummary', {
                    healthy: healthDependencies.filter(
                      (key) => dependencies[key],
                    ).length,
                    total: healthDependencies.length,
                  })}
                </span>
              </div>
              <div className="orbit-health-bars" aria-hidden="true">
                {healthDependencies.map((key) => (
                  <span
                    key={key}
                    data-health={dependencies[key] ? 'up' : 'down'}
                  />
                ))}
              </div>
            </>
          )}
          <ul className="flex flex-wrap gap-x-5 gap-y-2">
            {healthDependencies.map((dependency) => {
              const healthy = query.data.dependencies[dependency]
              const Icon = healthy ? CheckCircle2 : CircleAlert
              return (
                <li
                  className="flex items-center gap-2 text-sm"
                  key={dependency}
                  data-health={healthy ? 'up' : 'down'}
                >
                  <Icon
                    aria-hidden="true"
                    className={
                      healthy
                        ? 'size-4 text-success'
                        : 'size-4 text-destructive'
                    }
                  />
                  <span>
                    {t(dependency)} · {t(healthy ? 'healthy' : 'offline')}
                  </span>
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

function SystemVersionPanel() {
  const { t } = useTranslation(['system', 'common'])
  const result = useQuery({
    queryKey: ['system', 'version'],
    queryFn: async ({ signal }) =>
      (
        await apiClient.get<components['schemas']['SystemVersion']>(
          '/system/version',
          { signal },
        )
      ).data,
  })
  return (
    <section
      className="page-card rounded-lg border bg-card"
      aria-label={t('versionTitle')}
    >
      <h2 className="section-title">{t('versionTitle')}</h2>
      {result.isPending ? (
        <LoadingState />
      ) : result.isError ? (
        <ErrorState>
          {t(apiErrorMessage(result.error), { ns: 'common' })}
        </ErrorState>
      ) : (
        <dl className="grid grid-cols-[minmax(0,1fr)_auto] gap-3 text-sm">
          <dt>{t('platformVersion')}</dt>
          <dd className="font-mono">{result.data.platform_version}</dd>
          <dt>{t('apiVersion')}</dt>
          <dd className="font-mono">{result.data.api_version}</dd>
        </dl>
      )}
    </section>
  )
}

export function SystemMonitoringPage() {
  return (
    <div className="page page-layout-dashboard grid min-w-0 gap-5">
      <SystemHealth />
      <SystemVersionPanel />
    </div>
  )
}
