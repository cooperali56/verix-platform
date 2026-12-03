import { useEffect, useId, useState } from 'react'
import {
  Activity,
  ArrowRight,
  Check,
  GitBranch,
  Play,
  Send,
  Terminal,
  Workflow,
} from 'lucide-react'
import { useTranslation } from 'react-i18next'

import { Button } from '@/components/ui/button'
import { DataTable } from '@/components/ui/data-table'
import { DiffEditor } from '@/components/ui/diff-editor'
import { QualityChart } from '@/components/ui/quality-chart'
import {
  WorkspaceInspector,
  WorkspaceLog,
} from '@/components/ui/workspace-inspection'
import { WorkspacePanels } from '@/components/ui/workspace-panels'

const runs = [
  {
    id: 'RUN-184',
    name: 'checkout.spec.ts',
    branch: 'main',
    state: 'passed',
    duration: 24,
    total: 48,
  },
  {
    id: 'RUN-183',
    name: 'session.spec.ts',
    branch: 'auth/refresh',
    state: 'failed',
    duration: 31,
    total: 18,
  },
  {
    id: 'RUN-182',
    name: 'routes.spec.ts',
    branch: 'main',
    state: 'passed',
    duration: 16,
    total: 32,
  },
  {
    id: 'RUN-181',
    name: 'access.spec.ts',
    branch: 'rbac/readers',
    state: 'queued',
    duration: 0,
    total: 20,
  },
] as const
type Run = (typeof runs)[number]
type RunState = Run['state']
const states = ['queued', 'failed', 'passed'] as const
const inputClass =
  'w-full min-w-0 rounded-md border border-input bg-background px-3 py-2 text-sm'
const stateTone: Record<RunState, string> = {
  passed: 'bg-success/15 text-success',
  failed: 'bg-destructive/15 text-destructive',
  queued: 'bg-muted text-muted-foreground',
}

function RunStatus({ state }: { state: RunState }) {
  const { t } = useTranslation('assetWorkspaces')
  return (
    <span
      className={`inline-flex items-center whitespace-nowrap rounded-md px-2 py-0.5 text-xs font-medium ${stateTone[state]}`}
    >
      {t(`state.${state}`)}
    </span>
  )
}

export function RunExplorer() {
  const { t } = useTranslation('assetWorkspaces')
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<RunState | ''>('')
  const [selected, setSelected] = useState<Run>()
  const visible = runs.filter(
    (run) =>
      (!filter || run.state === filter) &&
      [run.id, run.branch, run.name].some((value) =>
        value.toLowerCase().includes(query.trim().toLowerCase()),
      ),
  )
  return (
    <div className="grid min-w-0 gap-4">
      <div className="grid gap-3 @sm:grid-cols-[1fr_auto]">
        <label className="grid gap-1.5 text-xs font-medium">
          {t('filterRuns')}
          <input
            className={inputClass}
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="checkout.spec.ts"
          />
        </label>
        <label className="grid gap-1.5 text-xs font-medium">
          {t('status')}
          <select
            className={inputClass}
            value={filter}
            onChange={(event) => setFilter(event.target.value as RunState | '')}
          >
            <option value="">{t('allStates')}</option>
            {states.map((state) => (
              <option key={state} value={state}>
                {t(`state.${state}`)}
              </option>
            ))}
          </select>
        </label>
      </div>
      <DataTable
        label={t('runs')}
        rows={visible}
        rowKey={(run) => run.id}
        empty={t('nothingFound')}
        columns={[
          {
            label: t('run'),
            key: 'run',
            render: (run) => (
              <Button
                variant="link"
                size="sm"
                type="button"
                className="h-auto p-0"
                aria-pressed={selected?.id === run.id}
                onClick={() => setSelected(run)}
              >
                {run.name}
              </Button>
            ),
          },
          {
            label: t('status'),
            key: 'state',
            render: (run) => <RunStatus state={run.state} />,
          },
          {
            label: t('branch'),
            key: 'branch',
            render: (run) => <code className="text-xs">{run.branch}</code>,
          },
          { label: t('checks'), key: 'total', render: (run) => run.total },
        ]}
      />
      {selected && <RunDetail run={selected} heading={selected.id} />}
    </div>
  )
}

function RunDetail({ run, heading }: { run: Run; heading: string }) {
  const { t } = useTranslation('assetWorkspaces')
  return (
    <div className="grid gap-3">
      <div>
        <h4 className="font-semibold">{heading}</h4>
        <p className="break-words text-sm text-muted-foreground">{run.name}</p>
      </div>
      <WorkspaceInspector
        entries={[
          {
            id: 'state',
            term: t('status'),
            value: <RunStatus state={run.state} />,
          },
          {
            id: 'branch',
            term: t('branch'),
            value: (
              <span className="inline-flex items-center gap-1.5">
                <GitBranch size={14} aria-hidden="true" />
                {run.branch}
              </span>
            ),
          },
          { id: 'checks', term: t('checks'), value: run.total },
          {
            id: 'duration',
            term: t('elapsed'),
            value: t('seconds', { count: run.duration }),
          },
        ]}
      />
    </div>
  )
}

export function RunWorkspace({
  showInspector = false,
}: {
  showInspector?: boolean
}) {
  const { t } = useTranslation('assetWorkspaces')
  const { t: portal } = useTranslation('frontendAssets')
  const [index, setIndex] = useState(0)
  const [inspector, setInspector] = useState(showInspector)
  const run = runs[index] ?? runs[0]
  return (
    <div className="grid gap-3">
      {showInspector && (
        <Button
          className="justify-self-end"
          type="button"
          size="sm"
          variant="outline"
          aria-pressed={inspector}
          onClick={() => setInspector(!inspector)}
        >
          {t('inspector')}
        </Button>
      )}
      <WorkspacePanels
        label={t('runs')}
        resizeLabel={t('resize')}
        className="h-[32rem] @min-[470px]:h-[25rem]"
        panes={[
          {
            id: 'runs',
            label: t('runs'),
            size: inspector ? 25 : 35,
            content: (
              <div className="grid gap-1">
                {runs.map((item, position) => (
                  <Button
                    key={item.id}
                    aria-label={`${portal('record')} ${position + 1}`}
                    aria-pressed={index === position}
                    className="h-auto min-w-0 justify-start px-2 py-2 text-left"
                    type="button"
                    size="sm"
                    variant={index === position ? 'secondary' : 'ghost'}
                    onClick={() => setIndex(position)}
                  >
                    <span className="grid min-w-0 gap-1">
                      <span className="truncate">{item.name}</span>
                      <code className="text-xs text-muted-foreground">
                        {item.id}
                      </code>
                    </span>
                  </Button>
                ))}
              </div>
            ),
          },
          {
            id: 'detail',
            label: t('details'),
            size: inspector ? 50 : 65,
            content: (
              <RunDetail
                run={run}
                heading={`${portal('details')} ${index + 1}`}
              />
            ),
          },
          ...(inspector
            ? [
                {
                  id: 'inspect',
                  label: t('inspector'),
                  size: 25,
                  content: (
                    <WorkspaceInspector
                      entries={[
                        {
                          id: 'file',
                          term: t('file'),
                          value: <code>{run.name}</code>,
                        },
                        {
                          id: 'runtime',
                          term: t('runtime'),
                          value: 'Chromium',
                        },
                        {
                          id: 'environment',
                          term: t('environment'),
                          value: 'CI',
                        },
                      ]}
                    />
                  ),
                },
              ]
            : []),
        ]}
      />
    </div>
  )
}

const trend = {
  '7d': [81, 85, 77, 89, 94, 91, 96],
  '30d': [61, 69, 72, 65, 81, 89, 87, 94],
} as const

export function RunOverview() {
  const { t } = useTranslation('assetWorkspaces')
  const [period, setPeriod] = useState<keyof typeof trend>('7d')
  const values = trend[period]
  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="font-medium">{t('qualityTrend')}</h4>
        <div className="flex gap-1">
          {(Object.keys(trend) as (keyof typeof trend)[]).map((key) => (
            <Button
              key={key}
              type="button"
              size="sm"
              variant={period === key ? 'secondary' : 'ghost'}
              aria-pressed={period === key}
              onClick={() => setPeriod(key)}
            >
              {t(`period.${key}`)}
            </Button>
          ))}
        </div>
      </div>
      <dl className="grid grid-cols-2 gap-3 @sm:grid-cols-3">
        <div className="grid gap-1 border-s ps-3">
          <dt className="text-xs text-muted-foreground">{t('passRate')}</dt>
          <dd className="text-2xl font-semibold tabular-nums">
            {values.at(-1)}%
          </dd>
        </div>
        <div className="grid gap-1 border-s ps-3">
          <dt className="text-xs text-muted-foreground">{t('checks')}</dt>
          <dd className="text-2xl font-semibold tabular-nums">
            {period === '7d' ? '118' : '420'}
          </dd>
        </div>
        <div className="grid gap-1 border-s ps-3">
          <dt className="text-xs text-muted-foreground">{t('median')}</dt>
          <dd className="text-2xl font-semibold tabular-nums">
            {t('seconds', { count: period === '7d' ? 24 : 31 })}
          </dd>
        </div>
      </dl>
      <QualityChart
        label={t('qualityTrend')}
        kind="area"
        points={values.map((passed, index) => ({
          id: `point-${index + 1}`,
          label: t('sampleIndex', { count: index + 1 }),
          passed,
          failed: 100 - passed,
        }))}
      />
    </div>
  )
}

export function ExecutionConsole() {
  const { t } = useTranslation('assetWorkspaces')
  const [level, setLevel] = useState<'all' | 'error'>('all')
  const [run, setRun] = useState(false)
  const [step, setStep] = useState(0)
  const entries = [t('logStart'), t('logAssertions'), t('logFailure')]
  useEffect(() => {
    if (!run || step >= 3) return
    const timer = window.setTimeout(() => setStep(step + 1), 400)
    return () => window.clearTimeout(timer)
  }, [run, step])
  return (
    <div className="grid min-w-0 gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <Button
          type="button"
          size="sm"
          disabled={run && step < 3}
          onClick={() => {
            setStep(0)
            setRun(true)
          }}
        >
          <Play aria-hidden="true" />
          {t('startRun')}
        </Button>
        <label className="flex gap-1.5 text-xs">
          {t('logLevel')}
          <select
            value={level}
            onChange={(event) =>
              setLevel(event.target.value as 'all' | 'error')
            }
          >
            <option value="all">{t('allStates')}</option>
            <option value="error">ERROR</option>
          </select>
        </label>
      </div>
      {run && (
        <progress
          className="w-full"
          aria-label={t('progress')}
          max={3}
          value={step}
        />
      )}
      <WorkspaceLog
        label={t('logs')}
        empty={t('noLogs')}
        entries={entries
          .slice(0, step)
          .map((text, index) => ({
            id: String(index),
            text,
            time: `09:42:0${index}`,
            level: index === 2 ? 'ERROR' : 'INFO',
          }))
          .filter((line) => level === 'all' || line.level === 'ERROR')}
      />
    </div>
  )
}

const responseChunks = ['response1', 'response2', 'response3'] as const

export function ConversationWorkspace() {
  const { t } = useTranslation('assetWorkspaces')
  const [prompt, setPrompt] = useState('')
  const [turn, setTurn] = useState('')
  const [chunk, setChunk] = useState(0)
  const [streaming, setStreaming] = useState(false)
  useEffect(() => {
    if (!streaming || chunk >= responseChunks.length) return
    const timer = window.setTimeout(() => setChunk(chunk + 1), 360)
    return () => window.clearTimeout(timer)
  }, [chunk, streaming])
  const busy = streaming && chunk < responseChunks.length
  return (
    <div className="grid gap-4">
      <p className="text-sm text-muted-foreground">{t('conversationIntro')}</p>
      {turn && (
        <div className="grid gap-3">
          <div className="ms-auto max-w-[90%] whitespace-pre-wrap break-words rounded-lg bg-muted p-3 text-sm">
            {turn}
          </div>
          {chunk > 0 && (
            <p className="max-w-prose border-s-2 border-primary ps-3 text-sm leading-6">
              {responseChunks
                .slice(0, chunk)
                .map((key) => t(key))
                .join(' ')}
            </p>
          )}
        </div>
      )}
      <div role="status" className="min-h-4 text-xs text-muted-foreground">
        {busy ? t('responding') : turn ? t('responseDone') : ''}
      </div>
      <form
        className="grid gap-2"
        onSubmit={(event) => {
          event.preventDefault()
          if (!prompt.trim() || busy) return
          setTurn(prompt.trim())
          setPrompt('')
          setChunk(0)
          setStreaming(true)
        }}
      >
        <label className="grid gap-1.5 text-xs font-medium">
          {t('prompt')}
          <textarea
            value={prompt}
            maxLength={800}
            onChange={(event) => setPrompt(event.target.value)}
            className={inputClass}
            rows={3}
          />
        </label>
        <div className="flex flex-wrap gap-2">
          <Button type="submit" size="sm" disabled={!prompt.trim() || busy}>
            <Send aria-hidden="true" />
            {t('send')}
          </Button>
          {busy && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => setStreaming(false)}
            >
              {t('stop')}
            </Button>
          )}
          <Button
            type="button"
            size="sm"
            variant="ghost"
            disabled={busy}
            onClick={() => setPrompt(t('promptExample'))}
          >
            {t('samplePrompt')}
          </Button>
        </div>
      </form>
    </div>
  )
}

export function RunBoard() {
  const { t } = useTranslation('assetWorkspaces')
  const [board, setBoard] = useState<Record<string, RunState>>(() =>
    Object.fromEntries(runs.map((run) => [run.id, run.state])),
  )
  return (
    <div className="grid min-w-0 gap-3 @min-[32rem]:grid-cols-3">
      {states.map((state) => (
        <section
          key={state}
          className="grid content-start gap-2 rounded-md border bg-muted/30 p-3"
        >
          <h4 className="flex items-center justify-between gap-2 text-sm font-medium">
            {t(`state.${state}`)}{' '}
            <span className="font-mono text-xs">
              {runs.filter(({ id }) => board[id] === state).length}
            </span>
          </h4>
          {runs
            .filter(({ id }) => board[id] === state)
            .map((run) => (
              <div
                key={run.id}
                className="grid min-w-0 gap-1.5 rounded-md border bg-card p-2"
              >
                <code className="text-xs text-muted-foreground">{run.id}</code>
                <p className="break-words text-sm font-medium">{run.name}</p>
                <label className="grid gap-1 text-xs">
                  {t('moveRun')}
                  <select
                    aria-label={`${t('moveRun')} · ${run.id}`}
                    className="min-w-0 rounded border bg-background px-1 py-1"
                    value={state}
                    onChange={(event) =>
                      setBoard({
                        ...board,
                        [run.id]: event.target.value as RunState,
                      })
                    }
                  >
                    {states.map((next) => (
                      <option key={next} value={next}>
                        {t(`state.${next}`)}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            ))}
        </section>
      ))}
    </div>
  )
}

export function ConfigWorkspace() {
  const { t } = useTranslation('assetWorkspaces')
  const [timeout, setTimeoutValue] = useState('30')
  const [runtime, setRuntime] = useState('chromium')
  const [saved, setSaved] = useState(false)
  const id = useId()
  return (
    <form
      className="mx-auto grid w-full max-w-xl gap-4"
      onSubmit={(event) => {
        event.preventDefault()
        setSaved(true)
      }}
    >
      <label className="grid gap-1.5 text-sm font-medium">
        {t('runtime')}
        <select
          className={inputClass}
          value={runtime}
          onChange={(event) => {
            setRuntime(event.target.value)
            setSaved(false)
          }}
        >
          <option value="chromium">Chromium</option>
          <option value="firefox">Firefox</option>
          <option value="webkit">WebKit</option>
        </select>
      </label>
      <label className="grid gap-1.5 text-sm font-medium">
        {t('timeout')}
        <input
          aria-describedby={id}
          className={inputClass}
          type="number"
          min={5}
          max={120}
          required
          value={timeout}
          onChange={(event) => {
            setTimeoutValue(event.target.value)
            setSaved(false)
          }}
        />
      </label>
      <p id={id} className="text-xs text-muted-foreground">
        {t('timeoutHelp')}
      </p>
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" size="sm">
          <Check aria-hidden="true" />
          {t('saveLocal')}
        </Button>
        <span role="status" className="text-xs">
          {saved ? t('savedLocal') : ''}
        </span>
      </div>
    </form>
  )
}

export function ConfigDiff() {
  const { t } = useTranslation('assetWorkspaces')
  const [expanded, setExpanded] = useState(false)
  const before = expanded
    ? {
        retries: 1,
        timeout: 30000,
        browser: 'chromium',
        trace: 'retain-on-failure',
      }
    : { retries: 1, timeout: 30000 }
  const after = expanded
    ? {
        retries: 2,
        timeout: 45000,
        browser: 'chromium',
        trace: 'retain-on-failure',
      }
    : { retries: 2, timeout: 45000 }
  return (
    <div className="grid gap-3">
      <label className="flex gap-2 text-sm">
        <input
          type="checkbox"
          checked={expanded}
          onChange={(event) => setExpanded(event.target.checked)}
        />
        {t('showUnchanged')}
      </label>
      <DiffEditor
        before={before}
        after={after}
        beforeLabel="v1.8.0"
        afterLabel="v1.9.0"
        label={t('diff')}
        empty={t('nothingFound')}
      />
    </div>
  )
}

const stages = ['prepare', 'execute', 'publish'] as const

export function FlowCanvas() {
  const { t } = useTranslation('assetWorkspaces')
  const [selected, setSelected] = useState<(typeof stages)[number]>('prepare')
  const [zoom, setZoom] = useState(100)
  return (
    <div className="grid gap-3">
      <label className="flex flex-wrap items-center gap-2 text-sm">
        {t('zoom')}{' '}
        <input
          type="range"
          min={75}
          max={150}
          step={25}
          value={zoom}
          onChange={(event) => setZoom(Number(event.target.value))}
        />
        <output>{zoom}%</output>
      </label>
      <div
        className="overflow-x-auto rounded-md border bg-muted/40 p-5"
        role="region"
        aria-label={t('flow')}
      >
        <div
          className="flex items-center gap-2"
          style={{ width: `${zoom}%`, minWidth: `${zoom * 4}px` }}
        >
          {stages.map((stage, index) => (
            <div key={stage} className="flex min-w-0 flex-1 items-center gap-2">
              {index > 0 && (
                <ArrowRight
                  className="shrink-0 text-muted-foreground"
                  size={16}
                  aria-hidden="true"
                />
              )}
              <Button
                className="min-w-0 flex-1 justify-start"
                variant={stage === selected ? 'secondary' : 'outline'}
                type="button"
                aria-pressed={selected === stage}
                onClick={() => setSelected(stage)}
              >
                <Workflow aria-hidden="true" />
                <span className="truncate">{t(`stage.${stage}`)}</span>
              </Button>
            </div>
          ))}
        </div>
      </div>
      <WorkspaceInspector
        entries={[
          {
            id: selected,
            term: t(`stage.${selected}`),
            value: t(`stageDetail.${selected}`),
          },
        ]}
      />
    </div>
  )
}

export function DocsWorkspace() {
  const { t } = useTranslation('assetWorkspaces')
  const [index, setIndex] = useState(0)
  const sections = ['setup', 'execute', 'review'] as const
  const section = sections[index] ?? sections[0]
  return (
    <div className="grid gap-4 @sm:grid-cols-[9rem_minmax(0,1fr)]">
      <nav aria-label={t('docsContents')} className="grid content-start gap-1">
        {sections.map((key, position) => (
          <Button
            key={key}
            size="sm"
            variant={position === index ? 'secondary' : 'ghost'}
            className="justify-start"
            aria-pressed={position === index}
            onClick={() => setIndex(position)}
          >
            {t(`docs.${key}`)}
          </Button>
        ))}
      </nav>
      <article className="grid content-start gap-3 border-s ps-4">
        <h4 className="font-semibold">{t(`docs.${section}`)}</h4>
        <p className="max-w-prose text-sm leading-6 text-muted-foreground">
          {t(`docsBody.${section}`)}
        </p>
        <pre className="overflow-x-auto rounded-md bg-muted p-3 text-xs">
          <code>
            {
              [
                'pnpm install --frozen-lockfile',
                'pnpm exec playwright test',
                'pnpm exec playwright show-report',
              ][index]
            }
          </code>
        </pre>
      </article>
    </div>
  )
}

export function ApplicationExample() {
  const { t } = useTranslation('assetWorkspaces')
  const [tab, setTab] = useState('overview')
  return (
    <div className="grid gap-3 @sm:grid-cols-[10rem_minmax(0,1fr)]">
      <nav
        aria-label={t('appNavigation')}
        className="grid content-start gap-1 border-e pe-2"
      >
        <Button
          type="button"
          variant={tab === 'overview' ? 'secondary' : 'ghost'}
          aria-pressed={tab === 'overview'}
          className="justify-start"
          size="sm"
          onClick={() => setTab('overview')}
        >
          <Activity aria-hidden="true" />
          {t('overview')}
        </Button>
        <Button
          type="button"
          variant={tab === 'console' ? 'secondary' : 'ghost'}
          aria-pressed={tab === 'console'}
          className="justify-start"
          size="sm"
          onClick={() => setTab('console')}
        >
          <Terminal aria-hidden="true" />
          {t('logs')}
        </Button>
      </nav>
      {tab === 'overview' ? <RunOverview /> : <ExecutionConsole />}
    </div>
  )
}
