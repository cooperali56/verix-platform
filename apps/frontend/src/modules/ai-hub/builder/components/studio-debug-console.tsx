import {
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  CircleStop,
  RefreshCw,
  TerminalSquare,
} from 'lucide-react'
import { useMemo, useState } from 'react'

import {
  Button,
  EmptyState,
  ErrorState,
  Icon,
  Skeleton,
  StatusBadge,
  useToast,
} from '@/design-system'
import type { AuthUser } from '@/modules/auth'
import { hasPermission } from '@/modules/auth'
import { userMessage } from '@/shared/api'
import { useApiResource } from '@/shared/hooks/use-api-resource'

import { runStatus } from '../../labels'
import {
  cancelBuilderRun,
  cancelRun,
  getBuilderRun,
  getRun,
  type AiRun,
  type BuilderRun,
  type BuilderRunAccepted,
} from '../builder-api'
import { shortId, stringifyJson } from '../builder-utils'
import { useRunStream, type RunStreamState } from '../use-run-stream'
import styles from '../builder-studio.module.css'

type ConsoleTab = 'output' | 'trace' | 'validation' | 'events'
type RunKind = 'builder' | 'debug'

type RunRow = {
  key: string
  kind: RunKind
  id: string
  businessNumber: string
  status: string
  summary: string | null
  output: Record<string, unknown> | null
  errorCode: string | null
  errorMessage: string | null
  usage: Record<string, unknown> | null
}

export type StudioDebugConsoleProps = {
  projectId: string
  user: AuthUser
  open: boolean
  onToggle: () => void
  builderRunIds: string[]
  debugRunIds: string[]
  activeRun: BuilderRunAccepted | null
  activeStream: RunStreamState
  onRefreshWorkspace: () => void
}

export function StudioDebugConsole({
  projectId,
  user,
  open,
  onToggle,
  builderRunIds,
  debugRunIds,
  activeRun,
  activeStream,
  onRefreshWorkspace,
}: StudioDebugConsoleProps) {
  const { toast } = useToast()
  const [tab, setTab] = useState<ConsoleTab>('output')
  const [selectedKey, setSelectedKey] = useState<string | null>(null)
  const [cancelling, setCancelling] = useState<string | null>(null)
  const canBuild = hasPermission(user, 'ai:builder:use')
  const canCancelBuilder = canBuild
  const canCancelRun = hasPermission(user, 'ai:run:cancel')

  const builderDetails = useApiResource(
    `studio-builder-runs:${projectId}:${builderRunIds.join(',')}`,
    async (signal) => {
      const results = await Promise.allSettled(
        builderRunIds.map((runId) => getBuilderRun(projectId, runId, signal)),
      )
      return results
        .filter(
          (result): result is PromiseFulfilledResult<BuilderRun> =>
            result.status === 'fulfilled',
        )
        .map((result) => result.value)
    },
    builderRunIds.length > 0,
  )

  const debugDetails = useApiResource(
    `studio-debug-runs:${projectId}:${debugRunIds.join(',')}`,
    async (signal) => {
      const results = await Promise.allSettled(
        debugRunIds.map((runId) => getRun(projectId, runId, signal)),
      )
      return results
        .filter(
          (result): result is PromiseFulfilledResult<AiRun> =>
            result.status === 'fulfilled',
        )
        .map((result) => result.value)
    },
    debugRunIds.length > 0,
  )

  const runs = useMemo<RunRow[]>(() => {
    const rows: RunRow[] = []
    for (const run of builderDetails.data ?? []) {
      rows.push({
        key: `builder:${run.run_id}`,
        kind: 'builder',
        id: run.run_id,
        businessNumber: run.business_number,
        status: run.status,
        summary: run.summary,
        output: (run.output as Record<string, unknown> | null) ?? null,
        errorCode: run.error_code,
        errorMessage: run.error_message,
        usage: (run.usage as Record<string, unknown> | null) ?? null,
      })
    }
    for (const run of debugDetails.data ?? []) {
      rows.push({
        key: `debug:${run.id}`,
        kind: 'debug',
        id: run.id,
        businessNumber: run.business_number,
        status: run.status,
        summary: null,
        output: (run.output as Record<string, unknown> | null) ?? null,
        errorCode: run.error_code,
        errorMessage: run.error_message,
        usage: (run.usage as Record<string, unknown> | null) ?? null,
      })
    }
    if (activeRun && !rows.some((row) => row.id === activeRun.run_id)) {
      rows.unshift({
        key: `builder:${activeRun.run_id}`,
        kind: 'builder',
        id: activeRun.run_id,
        businessNumber: activeRun.business_number,
        status: activeRun.status,
        summary: null,
        output: null,
        errorCode: null,
        errorMessage: null,
        usage: null,
      })
    }
    return rows
  }, [activeRun, builderDetails.data, debugDetails.data])

  const activeKey = activeRun ? `builder:${activeRun.run_id}` : null
  const effectiveKey =
    (selectedKey && runs.some((run) => run.key === selectedKey)
      ? selectedKey
      : null) ??
    activeKey ??
    runs[0]?.key ??
    null
  const selected = runs.find((run) => run.key === effectiveKey) ?? null
  const isActive = Boolean(
    selected && activeRun && selected.id === activeRun.run_id,
  )

  const replay = useRunStream({
    projectId,
    runId: selected?.id ?? null,
    path: selected?.kind === 'debug' ? 'run' : 'builder',
    enabled: open && Boolean(selected) && !isActive,
  })

  const stream = isActive ? activeStream : replay
  const displayStatus = stream.closeStatus ?? selected?.status ?? ''
  const terminal =
    stream.phase === 'closed' ||
    ['succeeded', 'failed', 'cancelled', 'timed_out'].includes(
      stream.closeStatus ?? selected?.status ?? '',
    )
  const events = stream.events
  const eventTypes = events.map((event) => event.type)
  const outputText = selected
    ? selected.kind === 'builder'
      ? selected.summary || stringifyJson(selected.output)
      : stringifyJson(selected.output)
    : ''

  async function cancelSelected() {
    if (!selected || terminal || cancelling) return
    if (selected.kind === 'builder' && !canCancelBuilder) return
    if (selected.kind === 'debug' && !canCancelRun) return
    setCancelling(selected.key)
    try {
      if (selected.kind === 'builder') {
        await cancelBuilderRun(projectId, selected.id)
      } else {
        await cancelRun(projectId, selected.id)
      }
      toast({
        tone: 'info',
        title: '取消请求已提交',
        description:
          '服务端进入 cancel_requested 或 cancelled 前，不会把请求标记为已取消。',
      })
      onRefreshWorkspace()
    } catch (caught) {
      toast({
        tone: 'danger',
        title: '取消失败',
        description: userMessage(caught, '取消请求失败，请稍后重试。'),
      })
    } finally {
      setCancelling(null)
    }
  }

  const loading =
    (builderDetails.status === 'loading' && builderRunIds.length > 0) ||
    (debugDetails.status === 'loading' && debugRunIds.length > 0)
  const failed =
    builderDetails.status === 'error' && debugDetails.status === 'error'

  return (
    <section
      className={styles.console}
      data-open={open ? 'true' : 'false'}
      aria-label="Debug Console"
    >
      <header className={styles.consoleHead}>
        <button
          type="button"
          className={styles.consoleToggle}
          onClick={onToggle}
          aria-expanded={open}
          aria-label={open ? '收起调试台' : '展开调试台'}
        >
          <Icon icon={TerminalSquare} size="sm" />
          <strong>Debug Console</strong>
          {open ? (
            <Icon icon={ChevronDown} size="sm" />
          ) : (
            <Icon icon={ChevronUp} size="sm" />
          )}
        </button>
        <div
          className={styles.consoleTabs}
          role="group"
          aria-label="调试台分类"
        >
          {(
            [
              ['output', 'Output'],
              ['trace', 'Trace'],
              ['validation', 'Validation'],
              ['events', 'Events'],
            ] as const
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              aria-pressed={tab === value}
              onClick={() => {
                setTab(value)
                if (!open) onToggle()
              }}
            >
              {label}
            </button>
          ))}
        </div>
        <div className={styles.consoleActions}>
          {selected ? (
            <StatusBadge
              tone={runStatus(stream.closeStatus ?? selected.status).tone}
            >
              {runStatus(stream.closeStatus ?? selected.status).label}
            </StatusBadge>
          ) : null}
          <Button
            variant="ghost"
            size="sm"
            leadingIcon={RefreshCw}
            onClick={() => {
              builderDetails.reload()
              debugDetails.reload()
              onRefreshWorkspace()
            }}
          >
            刷新
          </Button>
          {selected &&
          !terminal &&
          ((selected.kind === 'builder' && canCancelBuilder) ||
            (selected.kind === 'debug' && canCancelRun)) ? (
            <Button
              variant="secondary"
              size="sm"
              leadingIcon={CircleStop}
              loading={cancelling === selected.key}
              onClick={() => void cancelSelected()}
            >
              取消运行
            </Button>
          ) : null}
        </div>
      </header>

      {open ? (
        <div className={styles.consoleBody}>
          <div className={styles.runList} aria-label="运行列表">
            {loading ? (
              <Skeleton variant="rect" height={42} />
            ) : failed ? (
              <p className={styles.consoleEmpty}>运行列表加载失败。</p>
            ) : runs.length === 0 ? (
              <p className={styles.consoleEmpty}>暂无 Builder / Debug Run。</p>
            ) : (
              runs.map((run) => {
                const status = runStatus(run.status)
                return (
                  <button
                    key={run.key}
                    type="button"
                    data-active={run.key === effectiveKey || undefined}
                    onClick={() => setSelectedKey(run.key)}
                  >
                    <span>
                      {run.kind === 'builder' ? 'Builder' : 'Debug'} ·{' '}
                      {run.businessNumber}
                    </span>
                    <small>{status.label}</small>
                  </button>
                )
              })
            )}
            <div className={styles.runListNote}>
              Builder Run 与 Debug Run 分开记录。Debug Run 仅由 Builder
              受控工具或已发布 Capability 调试产生；本页不伪造草稿调试。
            </div>
          </div>

          <div className={styles.runResult}>
            {!selected ? (
              <EmptyState
                size="compact"
                icon={TerminalSquare}
                title="暂无运行"
                description="发送构建需求或由 Builder 产生调试运行后，可在此查看真实输出与事件。"
              />
            ) : tab === 'output' ? (
              <RunOutput
                run={selected}
                status={displayStatus}
                outputText={outputText}
              />
            ) : tab === 'trace' ? (
              <RunTrace run={selected} events={events} />
            ) : tab === 'validation' ? (
              <div className={styles.consoleNotice}>
                <Icon icon={AlertTriangle} size="sm" />
                <div>
                  <strong>运行成功不代表 Schema 或质量通过</strong>
                  <p>
                    后端未提供独立运行校验查询。本页不伪造 Validation
                    PASS，也不把 Builder 自动调试当作正式发布门禁。发布计划内的
                    checks/quality policy 以真实 Plan 数据为准。
                  </p>
                  {eventTypes.includes('validation.completed') ? (
                    <p>
                      事件流包含 validation.completed；请查看 Events 原始数据。
                    </p>
                  ) : null}
                </div>
              </div>
            ) : (
              <RunEvents
                events={events}
                phase={stream.phase}
                error={stream.error}
              />
            )}
          </div>
        </div>
      ) : null}
    </section>
  )
}

function RunOutput({
  run,
  status,
  outputText,
}: {
  run: RunRow
  status: string
  outputText: string
}) {
  return (
    <div className={styles.outputStack}>
      <div className={styles.outputHead}>
        <div>
          <strong>
            {run.kind === 'builder' ? 'Builder Run' : 'Debug Run'}{' '}
            {run.businessNumber}
          </strong>
          <small>{shortId(run.id)}</small>
        </div>
        <StatusBadge tone={runStatus(status).tone}>
          {runStatus(status).label}
        </StatusBadge>
      </div>
      {run.errorCode ? (
        <div className={styles.outputError} role="alert">
          <Icon icon={AlertTriangle} size="sm" />
          <div>
            <strong>{run.errorCode}</strong>
            <p>{run.errorMessage || '服务端未提供错误说明。'}</p>
          </div>
        </div>
      ) : null}
      {outputText ? (
        <pre className={styles.outputPre}>{outputText}</pre>
      ) : (
        <div className={styles.consoleEmpty}>
          {run.status === 'queued' || run.status === 'running'
            ? '运行尚未产生最终输出。'
            : '该运行没有可用输出。'}
        </div>
      )}
      <Usage run={run} />
    </div>
  )
}

function Usage({ run }: { run: RunRow }) {
  const usage = run.usage ?? {}
  const duration = usage.duration_ms
  const input = usage.input_tokens
  const output = usage.output_tokens
  return (
    <dl className={styles.usageGrid}>
      <div>
        <dt>输入 Token</dt>
        <dd>{typeof input === 'number' ? input : '未知'}</dd>
      </div>
      <div>
        <dt>输出 Token</dt>
        <dd>{typeof output === 'number' ? output : '未知'}</dd>
      </div>
      <div>
        <dt>耗时</dt>
        <dd>{typeof duration === 'number' ? `${duration} ms` : '未知'}</dd>
      </div>
      <div>
        <dt>成本</dt>
        <dd>{usage.cost_known === true ? '已确认' : '未知'}</dd>
      </div>
    </dl>
  )
}

function RunTrace({
  run,
  events,
}: {
  run: RunRow
  events: RunStreamState['events']
}) {
  if (events.length === 0) {
    return (
      <div className={styles.consoleEmpty}>
        暂无事件。Trace 只展示后端持久化的生命周期/工具事件，不展示隐藏推理。
      </div>
    )
  }
  return (
    <div className={styles.traceStack}>
      <p className={styles.traceNote}>
        {run.kind === 'builder' ? 'Builder Run' : 'Debug Run'}{' '}
        生命周期与工具事件； 后端未提供步骤级 Trace。
      </p>
      <ol className={styles.traceList}>
        {events.map((event) => (
          <li key={`${event.seq}-${event.type}`}>
            <span>#{event.seq}</span>
            <code>{event.type}</code>
            <span>{stringifyEventData(event.data)}</span>
          </li>
        ))}
      </ol>
    </div>
  )
}

function RunEvents({
  events,
  phase,
  error,
}: {
  events: RunStreamState['events']
  phase: RunStreamState['phase']
  error: string | null
}) {
  if (error && events.length === 0) {
    return <ErrorState title="事件流不可用" description={error} />
  }
  if (events.length === 0) {
    return (
      <div className={styles.consoleEmpty}>
        {phase === 'connecting' || phase === 'reconnecting'
          ? '正在恢复事件流…'
          : '暂无事件。'}
      </div>
    )
  }
  return (
    <ol className={styles.eventList}>
      {events.map((event) => (
        <li key={`${event.seq}-${event.type}`}>
          <div>
            <span>#{event.seq}</span>
            <code>{event.type}</code>
          </div>
          <pre>{stringifyJson(event.data)}</pre>
        </li>
      ))}
    </ol>
  )
}

function stringifyEventData(data: Record<string, unknown>): string {
  const entries = Object.entries(data)
  if (entries.length === 0) return '无附加字段'
  return entries
    .slice(0, 3)
    .map(([key, value]) => `${key}=${String(value)}`)
    .join(' · ')
}
