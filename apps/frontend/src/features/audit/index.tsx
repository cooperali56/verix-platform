import { useMutation, useQuery } from '@tanstack/react-query'
import { Download } from 'lucide-react'
import { useId, useRef, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import { apiClient } from '@/api/client'
import { apiErrorMessage } from '@/api/errors'
import type { components, paths } from '@/api/generated/schema'
import { Button } from '@/components/ui/button'
import { DataTable } from '@/components/ui/data-table'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@/components/ui/dialog'
import { DiffEditor } from '@/components/ui/diff-editor'
import { ErrorState, LoadingState } from '@/components/ui/feedback'
import { AccessDenied, can, usePermissions } from '@/features/auth'

import labels from '@/i18n/audit/en-US.json'

type Event = components['schemas']['EventDetails']
type Option = components['schemas']['EventOption']
type Filters = NonNullable<
  paths['/api/v1/audit/events']['get']['parameters']['query']
>
type EventPage =
  paths['/api/v1/audit/events']['get']['responses'][200]['content']['application/json']
const groups = ['operation', 'login', 'security'] as const
const outcomes = ['success', 'failure', 'denied'] as const
const pageSize = 20

function useLabels() {
  const { t } = useTranslation('audit')
  return (value: string) =>
    Object.hasOwn(labels, value)
      ? t(value as keyof typeof labels, { keySeparator: false })
      : value
}

function useDate() {
  const { i18n } = useTranslation()
  const formatter = new Intl.DateTimeFormat(i18n.resolvedLanguage, {
    dateStyle: 'medium',
    timeStyle: 'medium',
  })
  return (date: string) => formatter.format(new Date(date))
}

function Result({ outcome }: { outcome: Event['outcome'] }) {
  const { t } = useTranslation('audit')
  const tone = {
    success: 'text-success',
    failure: 'text-destructive',
    denied: 'text-warning',
  }
  return (
    <span
      className={`inline-flex rounded-md border px-2 py-0.5 text-xs font-semibold ${tone[outcome]}`}
    >
      {t(outcome)}
    </span>
  )
}

function Details({ id }: { id: string }) {
  const { t } = useTranslation(['audit', 'common'])
  const label = useLabels()
  const date = useDate()
  const result = useQuery({
    queryKey: ['audit', 'detail', id],
    queryFn: async ({ signal }) =>
      (await apiClient.get<Event>(`/audit/events/${id}`, { signal })).data,
  })
  if (result.isPending) return <LoadingState />
  if (result.isError)
    return (
      <ErrorState>
        {t(apiErrorMessage(result.error), { ns: 'common' })}
      </ErrorState>
    )
  const event = result.data
  const facts = [
    [t('time'), date(event.occurred_at)],
    [t('actor'), event.actor_id],
    [t('module'), label(event.module)],
    [
      t('resource'),
      [event.resource, event.resource_id].filter(Boolean).join(' · '),
    ],
    [t('request'), event.request_id],
    [t('source'), event.source_ip],
    [t('status'), event.status_code],
  ]
  return (
    <div className="grid min-w-0 gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="font-semibold">{label(event.action)}</h3>
        <Result outcome={event.outcome} />
      </div>
      <dl className="grid gap-3 text-sm sm:grid-cols-2">
        {facts.map(([name, value]) => (
          <div className="min-w-0" key={name}>
            <dt className="text-muted-foreground">{name}</dt>
            <dd className="break-all">{value ?? t('unknown')}</dd>
          </div>
        ))}
      </dl>
      <div className="grid gap-2">
        <h3 className="font-semibold">{t('diff')}</h3>
        <DiffEditor
          before={event.before}
          after={event.after}
          beforeLabel={t('before')}
          afterLabel={t('after')}
          label={t('diff')}
          empty={t('none')}
        />
      </div>
    </div>
  )
}

function EventFilters({
  category,
  options,
  apply,
}: {
  category: Event['category']
  options: Option[]
  apply: (filters: Filters) => void
}) {
  const { t } = useTranslation('audit')
  const label = useLabels()
  const modules = Array.from(
    new Set(
      options
        .filter((option) => option.category === category)
        .map(({ module }) => module),
    ),
  )
  const [module, setModule] = useState('')
  const [action, setAction] = useState('')
  const actionOptions = options.filter(
    (option) =>
      option.category === category && (!module || option.module === module),
  )
  const id = useId()

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const read = (key: string) => String(data.get(key) ?? '') || undefined
    const iso = (key: string) => {
      const value = read(key)
      return value ? new Date(value).toISOString() : undefined
    }
    apply({
      start: iso('start'),
      end: iso('end'),
      actor_id: read('actor'),
      module: module || undefined,
      action: action || undefined,
      outcome: outcomes.find((item) => item === read('outcome')),
    })
  }
  return (
    <form
      className="grid gap-4 rounded-lg border bg-card p-4"
      onSubmit={submit}
      onReset={() => {
        setModule('')
        setAction('')
        apply({})
      }}
    >
      <div className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
        <label className="grid gap-1.5 text-sm font-medium">
          {t('start')}
          <input
            className="role-input min-w-0"
            type="datetime-local"
            name="start"
          />
        </label>
        <label className="grid gap-1.5 text-sm font-medium">
          {t('end')}
          <input
            className="role-input min-w-0"
            type="datetime-local"
            name="end"
          />
        </label>
        <label className="grid gap-1.5 text-sm font-medium">
          {t('actor')}
          <input
            className="role-input"
            name="actor"
            pattern="[0-9a-fA-F]{8}(-[0-9a-fA-F]{4}){3}-[0-9a-fA-F]{12}"
          />
        </label>
        <label className="grid gap-1.5 text-sm font-medium">
          {t('module')}
          <select
            className="role-input"
            value={module}
            onChange={(event) => {
              setModule(event.target.value)
              setAction('')
            }}
          >
            <option value="">{t('all')}</option>
            {modules.map((item) => (
              <option key={item} value={item}>
                {label(item)}
              </option>
            ))}
          </select>
        </label>
        <label className="grid gap-1.5 text-sm font-medium">
          {t('action')}
          <select
            className="role-input"
            value={action}
            onChange={(event) => setAction(event.target.value)}
          >
            <option value="">{t('all')}</option>
            {actionOptions.map(({ action }) => (
              <option key={action} value={action}>
                {label(action)}
              </option>
            ))}
          </select>
        </label>
        <label className="grid gap-1.5 text-sm font-medium" htmlFor={id}>
          {t('outcome')}
          <select className="role-input" id={id} name="outcome">
            <option value="">{t('all')}</option>
            {outcomes.map((item) => (
              <option key={item} value={item}>
                {t(item)}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button type="submit">{t('filter')}</Button>
        <Button type="reset" variant="outline">
          {t('clear')}
        </Button>
      </div>
    </form>
  )
}

function AuditCenter({ mayExport }: { mayExport: boolean }) {
  const { t } = useTranslation(['audit', 'common'])
  const label = useLabels()
  const date = useDate()
  const [category, setCategory] = useState<Event['category']>('operation')
  const [filters, setFilters] = useState<Filters>({})
  const [offset, setOffset] = useState(0)
  const [selected, setSelected] = useState('')
  const trigger = useRef<HTMLButtonElement>(null)
  const catalog = useQuery({
    queryKey: ['audit', 'catalog'],
    queryFn: async ({ signal }) =>
      (await apiClient.get<Option[]>('/audit/catalog', { signal })).data,
  })
  const params = { ...filters, category }
  const result = useQuery({
    queryKey: ['audit', 'events', params, offset],
    queryFn: async ({ signal }) =>
      (
        await apiClient.get<EventPage>('/audit/events', {
          params: { ...params, offset, limit: pageSize },
          signal,
        })
      ).data,
  })
  const exporter = useMutation({
    mutationFn: async () => {
      const { data } = await apiClient.get<Blob>('/audit/export', {
        params,
        responseType: 'blob',
      })
      const url = URL.createObjectURL(data)
      const anchor = document.createElement('a')
      anchor.href = url
      anchor.download = 'verix-audit.ndjson'
      anchor.click()
      setTimeout(() => URL.revokeObjectURL(url), 1000)
    },
    onError: (error) =>
      toast.error(t(apiErrorMessage(error), { ns: 'common' })),
  })

  return (
    <div className="page page-layout-fluid grid min-w-0 gap-5">
      <div className="flex justify-end">
        {mayExport && (
          <Button
            variant="outline"
            title={t('exportHint')}
            disabled={exporter.isPending}
            onClick={() => exporter.mutate()}
          >
            <Download data-icon="inline-start" aria-hidden="true" />
            {t('export')}
          </Button>
        )}
      </div>
      <div className="grid min-w-0 gap-4">
        <nav
          className="flex flex-wrap gap-2 rounded-lg border bg-card p-2"
          aria-label={t('categories')}
        >
          {groups.map((group) => (
            <Button
              key={group}
              className="justify-start"
              variant={group === category ? 'secondary' : 'ghost'}
              aria-current={group === category ? 'true' : undefined}
              onClick={() => {
                setCategory(group)
                setFilters({})
                setOffset(0)
              }}
            >
              {t(group)}
            </Button>
          ))}
        </nav>
        <div className="grid min-w-0 content-start gap-5">
          <EventFilters
            key={category}
            category={category}
            options={catalog.data ?? []}
            apply={(next) => {
              setFilters(next)
              setOffset(0)
            }}
          />
          {catalog.isError && (
            <ErrorState>
              {t(apiErrorMessage(catalog.error), { ns: 'common' })}
            </ErrorState>
          )}
          {result.isPending ? (
            <LoadingState />
          ) : result.isError ? (
            <ErrorState>
              {t(apiErrorMessage(result.error), { ns: 'common' })}
            </ErrorState>
          ) : (
            <>
              <DataTable
                label={t(category)}
                rows={result.data.items}
                rowKey={(row) => row.id}
                empty={t('empty')}
                columns={[
                  {
                    key: 'time',
                    label: t('time'),
                    render: (row) => date(row.occurred_at),
                  },
                  {
                    key: 'type',
                    label: t('action'),
                    render: (row) => (
                      <Button
                        variant="ghost"
                        size="sm"
                        className="-ml-2"
                        onClick={(event) => {
                          trigger.current = event.currentTarget
                          setSelected(row.id)
                        }}
                      >
                        {label(row.action)}
                      </Button>
                    ),
                  },
                  {
                    key: 'actor',
                    label: t('actor'),
                    render: (row) => (
                      <code className="text-xs">
                        {row.actor_id ?? t('unknown')}
                      </code>
                    ),
                  },
                  {
                    key: 'module',
                    label: t('module'),
                    render: (row) => label(row.module),
                  },
                  {
                    key: 'result',
                    label: t('outcome'),
                    render: (row) => <Result outcome={row.outcome} />,
                  },
                ]}
              />
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span role="status" className="text-sm text-muted-foreground">
                  {t('count', {
                    total: result.data.total,
                    page: offset / pageSize + 1,
                  })}
                </span>
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={!offset}
                    onClick={() => setOffset(offset - pageSize)}
                  >
                    {t('previous')}
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={offset + pageSize >= result.data.total}
                    onClick={() => setOffset(offset + pageSize)}
                  >
                    {t('next')}
                  </Button>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
      <Dialog
        open={Boolean(selected)}
        onOpenChange={(open) => {
          if (!open) setSelected('')
        }}
      >
        <DialogContent
          placement="inline-end"
          onCloseAutoFocus={(event) => {
            event.preventDefault()
            trigger.current?.focus()
          }}
        >
          <DialogTitle>{t('details')}</DialogTitle>
          <DialogDescription className="sr-only">
            {t('intro')}
          </DialogDescription>
          {selected && <Details id={selected} />}
        </DialogContent>
      </Dialog>
    </div>
  )
}

export function AuditPage() {
  const permissions = usePermissions()
  return can(permissions, 'audit:read') ? (
    <AuditCenter mayExport={can(permissions, 'audit:export')} />
  ) : (
    <AccessDenied />
  )
}
