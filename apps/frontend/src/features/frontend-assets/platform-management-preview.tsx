import {
  Activity,
  Check,
  Clock,
  Layers,
  Search,
  Settings,
  Shield,
  Users,
} from 'lucide-react'
import { useId, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { Button } from '@/components/ui/button'
import { DataTable } from '@/components/ui/data-table'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import {
  ManagementCard,
  ManagementFilterBar,
  MetricCard,
  StatusLabel,
} from '@/components/ui/management-display'
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/feedback'
import { PlatformManagementLayout } from '@/design-system/platform-management-layout'

const modules = {
  identity: ['users', 'roles', 'matrix'],
  operations: ['monitoring', 'records', 'schedules'],
  audit: ['operation', 'login', 'security'],
  configuration: ['platform', 'policy', 'defaults'],
} as const

type Module = keyof typeof modules
type View = (typeof modules)[Module][number]
type PreviewState = 'ready' | 'loading' | 'empty' | 'error'

const states: readonly PreviewState[] = ['ready', 'loading', 'empty', 'error']
const records = [
  { id: 'DEMO-01', tone: 'success' },
  { id: 'DEMO-02', tone: 'success' },
  { id: 'DEMO-03', tone: 'warning' },
  { id: 'DEMO-04', tone: 'neutral' },
] as const
const exampleIds = records.slice(0, 2).map(({ id }) => id)
const filters = ['all', 'success', 'warning', 'neutral'] as const
type StatusFilter = (typeof filters)[number]
const metricIcons = {
  all: Layers,
  success: Check,
  warning: Clock,
  neutral: Shield,
}
const moduleIcons = {
  identity: Users,
  operations: Activity,
  audit: Shield,
  configuration: Settings,
}

function RecordDetails({ id, tone }: (typeof records)[number]) {
  const { t } = useTranslation('assetWorkspaces')
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="ghost" size="sm">
          {t('platformTemplate.details')}
        </Button>
      </DialogTrigger>
      <DialogContent placement="inline-end">
        <DialogTitle>{t('platformTemplate.details')}</DialogTitle>
        <DialogDescription>
          {t('platformTemplate.demoNotice')}
        </DialogDescription>
        <ManagementCard>
          <dl className="grid grid-cols-[auto_1fr] items-center gap-3 text-sm">
            <dt className="text-muted-foreground">
              {t('platformTemplate.record')}
            </dt>
            <dd className="font-mono">{id}</dd>
            <dt className="text-muted-foreground">{t('status')}</dt>
            <dd>
              <span className="whitespace-nowrap">
                <StatusLabel tone={tone}>
                  {t(`platformTemplate.status.${tone}`)}
                </StatusLabel>
              </span>
            </dd>
          </dl>
        </ManagementCard>
      </DialogContent>
    </Dialog>
  )
}

function isConfiguration(view: View) {
  return view === 'platform' || view === 'policy' || view === 'defaults'
}

function ExampleContent({
  view,
  query,
  filter,
  formId,
}: {
  view: View
  query: string
  filter: StatusFilter
  formId: string
}) {
  const { t } = useTranslation('assetWorkspaces')
  const [selected, setSelected] = useState(exampleIds[0])
  const [saved, setSaved] = useState(false)

  if (isConfiguration(view))
    return (
      <form
        id={formId}
        className="grid max-w-xl gap-3"
        onSubmit={(event) => {
          event.preventDefault()
          setSaved(true)
        }}
      >
        <label className="grid max-w-xl gap-2 text-sm">
          {t('platformTemplate.exampleValue')}
          <input
            className="role-input"
            required
            onChange={() => setSaved(false)}
          />
        </label>
        {saved && (
          <p role="status" className="text-sm text-success">
            {t('savedLocal')}
          </p>
        )}
      </form>
    )

  if (view === 'monitoring')
    return (
      <ManagementCard>
        <h2 className="section-title">{t('platformTemplate.health')}</h2>
        <ul className="grid gap-2 text-sm">
          {['PostgreSQL', 'Redis', 'RabbitMQ'].map((name) => (
            <li
              className="flex flex-wrap justify-between gap-2 border-t pt-2"
              key={name}
            >
              <span>{name}</span>
              <StatusLabel tone="success">
                {t('platformTemplate.healthy')}
              </StatusLabel>
            </li>
          ))}
        </ul>
      </ManagementCard>
    )

  if (view === 'roles')
    return (
      <div className="grid min-w-0 gap-3 @md:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
        <ManagementCard>
          {exampleIds.map((id) => (
            <Button
              key={id}
              variant="ghost"
              aria-pressed={selected === id}
              onClick={() => setSelected(id)}
            >
              {id}
            </Button>
          ))}
        </ManagementCard>
        <ManagementCard>
          <h2 className="section-title">{selected}</h2>
          <p className="text-sm text-muted-foreground">
            {t('platformTemplate.permissionDetails')}
          </p>
        </ManagementCard>
      </div>
    )

  const matrix = view === 'matrix'
  const rows = records.filter(
    ({ id, tone }) =>
      id.toLowerCase().includes(query.trim().toLowerCase()) &&
      (matrix || filter === 'all' || filter === tone),
  )
  return (
    <DataTable
      label={t(`platformTemplate.view.${view}`)}
      rows={rows}
      rowKey={({ id }) => id}
      empty={t('nothingFound')}
      columns={[
        {
          key: 'record',
          label: t(
            matrix ? 'platformTemplate.permission' : 'platformTemplate.record',
          ),
          render: ({ id }) => <span className="font-mono">{id}</span>,
        },
        {
          key: 'status',
          label: t(matrix ? 'platformTemplate.exampleRole' : 'status'),
          render: ({ tone }) =>
            matrix ? (
              t('platformTemplate.granted')
            ) : (
              <span className="whitespace-nowrap">
                <StatusLabel tone={tone}>
                  {t(`platformTemplate.status.${tone}`)}
                </StatusLabel>
              </span>
            ),
        },
        ...(matrix
          ? []
          : [
              {
                key: 'details',
                label: t('platformTemplate.actions'),
                render: (record: (typeof records)[number]) => (
                  <RecordDetails {...record} />
                ),
              },
            ]),
      ]}
    />
  )
}

export function PlatformManagementPreview() {
  const { t } = useTranslation('assetWorkspaces')
  const [module, setModule] = useState<Module>('identity')
  const [view, setView] = useState<View>('users')
  const [state, setState] = useState<PreviewState>('ready')
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<StatusFilter>('all')
  const formId = useId()
  const configuration = isConfiguration(view)
  const searchable = !configuration && view !== 'monitoring' && view !== 'roles'
  const showMetrics = searchable && view !== 'matrix'
  const ModuleIcon = moduleIcons[module]

  function resetFilters() {
    setQuery('')
    setFilter('all')
  }

  return (
    <div className="grid min-w-0 gap-3">
      <div className="flex flex-wrap items-end gap-3">
        <label className="grid gap-1.5 text-sm">
          {t('platformTemplate.module')}
          <select
            className="role-input"
            value={module}
            onChange={(event) => {
              const next = (Object.keys(modules) as Module[]).find(
                (key) => key === event.target.value,
              )
              if (!next) return
              setModule(next)
              setView(modules[next][0])
              resetFilters()
            }}
          >
            {(Object.keys(modules) as Module[]).map((key) => (
              <option key={key} value={key}>
                {t(`platformTemplate.moduleTitle.${key}`)}
              </option>
            ))}
          </select>
        </label>
        <label className="grid gap-1.5 text-sm">
          {t('platformTemplate.state')}
          <select
            className="role-input"
            value={state}
            onChange={(event) => {
              const next = states.find((item) => item === event.target.value)
              if (next) setState(next)
            }}
          >
            {states.map((item) => (
              <option key={item} value={item}>
                {t(`platformTemplate.${item}`)}
              </option>
            ))}
          </select>
        </label>
      </div>
      <p className="text-sm text-muted-foreground">
        {t('platformTemplate.demoNotice')}
      </p>
      <div className="@container/main min-w-0 rounded-lg border bg-background">
        <PlatformManagementLayout
          title={
            <span className="flex items-center gap-2">
              <ModuleIcon
                className="size-6 shrink-0 text-(--orbit-hero-muted)"
                aria-hidden="true"
              />
              {t(`platformTemplate.moduleTitle.${module}`)}
            </span>
          }
          description={t(`platformTemplate.description.${module}`)}
          headingLevel={2}
          actions={
            configuration && (
              <Button type="submit" form={formId} disabled={state !== 'ready'}>
                {t('saveLocal')}
              </Button>
            )
          }
          navigation={
            <nav
              className="flex flex-wrap gap-1 @min-[39rem]/main:flex-col"
              aria-label={t('platformTemplate.sections')}
            >
              {modules[module].map((item) => (
                <Button
                  key={item}
                  size="sm"
                  variant={view === item ? 'secondary' : 'ghost'}
                  className="justify-start whitespace-normal text-start"
                  aria-current={view === item ? 'true' : undefined}
                  onClick={() => {
                    setView(item)
                    resetFilters()
                  }}
                >
                  {t(`platformTemplate.view.${item}`)}
                </Button>
              ))}
            </nav>
          }
        >
          {state === 'loading' ? (
            <LoadingState />
          ) : state === 'empty' ? (
            <EmptyState />
          ) : state === 'error' ? (
            <ErrorState>{t('platformTemplate.error')}</ErrorState>
          ) : (
            <>
              {showMetrics && (
                <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,9rem),1fr))] gap-(--layout-gap)">
                  {filters.map((tone) => (
                    <MetricCard
                      key={tone}
                      label={t(`platformTemplate.status.${tone}`)}
                      value={
                        tone === 'all'
                          ? records.length
                          : records.filter((record) => record.tone === tone)
                              .length
                      }
                      icon={metricIcons[tone]}
                      tone={tone === 'all' ? 'neutral' : tone}
                    />
                  ))}
                </div>
              )}
              {searchable && (
                <ManagementFilterBar
                  label={t('platformTemplate.filters')}
                  actions={
                    (query || filter !== 'all') && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={resetFilters}
                      >
                        {t('reset')}
                      </Button>
                    )
                  }
                >
                  <label className="grid w-full min-w-0 gap-1 text-sm @min-[39rem]/main:max-w-64">
                    {t('platformTemplate.search')}
                    <span className="relative">
                      <Search
                        className="pointer-events-none absolute inset-s-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
                        aria-hidden="true"
                      />
                      <input
                        className="role-input w-full min-w-0 ps-9!"
                        type="search"
                        placeholder={t('platformTemplate.filter')}
                        value={query}
                        onChange={(event) => setQuery(event.target.value)}
                      />
                    </span>
                  </label>
                  {showMetrics && (
                    <label className="grid gap-1 text-sm">
                      {t('status')}
                      <select
                        className="role-input"
                        value={filter}
                        onChange={(event) => {
                          const next = filters.find(
                            (item) => item === event.target.value,
                          )
                          if (next) setFilter(next)
                        }}
                      >
                        {filters.map((item) => (
                          <option key={item} value={item}>
                            {t(`platformTemplate.status.${item}`)}
                          </option>
                        ))}
                      </select>
                    </label>
                  )}
                </ManagementFilterBar>
              )}
              <ExampleContent
                key={view}
                view={view}
                query={query}
                filter={filter}
                formId={formId}
              />
            </>
          )}
        </PlatformManagementLayout>
      </div>
    </div>
  )
}
