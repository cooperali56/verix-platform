import { useCallback, useEffect, useState } from 'react'

import {
  Button,
  Drawer,
  EmptyState,
  ErrorState,
  Input,
  Skeleton,
  StatusBadge,
  useToast,
} from '@/design-system'
import { hasPermission, useAuth } from '@/modules/auth'
import { isApiError, userMessage } from '@/shared/api/errors'
import { useDocumentTitle } from '@/shared/lib/use-document-title'

import {
  formatDateTime,
  formatInterval,
  schedules,
  taskLabel,
  updateSchedule,
  type ScheduleSummary,
} from './api'
import { PlatformWorkspace } from './platform-workspace'
import styles from './platform-workspace.module.css'

const BAR_CLASSES = [
  styles.dotViridian ?? '',
  styles.dotCobalt ?? '',
  styles.dotMarigold ?? '',
  styles.dotBerry ?? '',
]

const INTERVAL_PRESETS = [
  { label: '15 分钟', seconds: 900 },
  { label: '1 小时', seconds: 3600 },
  { label: '6 小时', seconds: 21600 },
  { label: '24 小时', seconds: 86400 },
] as const

function ScheduleIntervalForm({
  schedule,
  saving,
  onSave,
}: {
  schedule: ScheduleSummary
  saving: boolean
  onSave: (intervalSeconds: number) => void
}) {
  const [seconds, setSeconds] = useState(String(schedule.interval_seconds))
  const [error, setError] = useState<string | null>(null)

  function handleApply() {
    const parsed = Number(seconds)
    if (!Number.isInteger(parsed) || parsed < 60) {
      setError('周期至少为 60 秒的整数。')
      return
    }
    setError(null)
    onSave(parsed)
  }

  return (
    <>
      <Input
        label="执行周期（秒）"
        type="number"
        min={60}
        step={60}
        value={seconds}
        disabled={saving}
        error={error ?? undefined}
        onChange={(event) => setSeconds(event.target.value)}
      />
      <div className={styles.presetRow}>
        {INTERVAL_PRESETS.map((preset) => (
          <Button
            key={preset.seconds}
            variant="secondary"
            size="sm"
            disabled={saving}
            onClick={() => setSeconds(String(preset.seconds))}
          >
            {preset.label}
          </Button>
        ))}
      </div>
      <div className={styles.pagerBtns} style={{ justifyContent: 'flex-end' }}>
        <Button
          variant="vermilion"
          size="sm"
          loading={saving}
          onClick={handleApply}
        >
          保存周期
        </Button>
      </div>
    </>
  )
}

export function SchedulePage() {
  useDocumentTitle('调度管理 · VERIX')
  const { state } = useAuth()
  const { toast } = useToast()
  const authUser = state.status === 'authenticated' ? state.user : null
  const canSchedule = hasPermission(authUser, 'task:schedule')

  const [items, setItems] = useState<ScheduleSummary[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<{
    message: string
    requestId?: string
  } | null>(null)
  const [tick, setTick] = useState(0)
  const [editing, setEditing] = useState<ScheduleSummary | null>(null)
  const [busyKind, setBusyKind] = useState<string | null>(null)

  const reload = useCallback(() => {
    setTick((current) => current + 1)
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    schedules(controller.signal)
      .then((list) => {
        setItems(list)
        setError(null)
        setLoading(false)
      })
      .catch((caught: unknown) => {
        if (controller.signal.aborted) return
        setError({
          message: userMessage(caught, '无法加载调度列表。'),
          requestId: isApiError(caught) ? caught.requestId : undefined,
        })
        setLoading(false)
      })
    return () => controller.abort()
  }, [tick])

  async function handleToggle(item: ScheduleSummary) {
    if (!canSchedule) return
    setBusyKind(item.kind)
    try {
      await updateSchedule(item.kind, {
        enabled: !item.enabled,
        interval_seconds: item.interval_seconds,
        version: item.version,
      })
      toast(
        `${taskLabel(item.kind)} 已${item.enabled ? '暂停' : '启用'}`,
        'success',
      )
      reload()
    } catch (caught) {
      toast(userMessage(caught, '更新调度状态失败。'), 'error')
    } finally {
      setBusyKind(null)
    }
  }

  async function handleSaveInterval(
    item: ScheduleSummary,
    intervalSeconds: number,
  ) {
    setBusyKind(item.kind)
    try {
      await updateSchedule(item.kind, {
        enabled: item.enabled,
        interval_seconds: intervalSeconds,
        version: item.version,
      })
      toast(
        `${taskLabel(item.kind)} 周期已更新为${formatInterval(intervalSeconds)}`,
        'success',
      )
      setEditing(null)
      reload()
    } catch (caught) {
      toast(userMessage(caught, '更新调度周期失败。'), 'error')
    } finally {
      setBusyKind(null)
    }
  }

  return (
    <PlatformWorkspace>
      {error ? (
        <div className={`${styles.card} ${styles.pad}`}>
          <ErrorState
            title={error.message}
            requestId={error.requestId}
            onRetry={() => {
              setLoading(true)
              reload()
            }}
          />
        </div>
      ) : loading ? (
        <div className={`${styles.card} ${styles.pad}`}>
          <Skeleton lines={4} />
        </div>
      ) : items.length === 0 ? (
        <div className={`${styles.card} ${styles.pad}`}>
          <EmptyState title="暂无定时调度策略" />
        </div>
      ) : (
        <section className={styles.grid2} aria-label="定时调度列表">
          {items.map((item, idx) => {
            const barClass = BAR_CLASSES[idx % BAR_CLASSES.length] ?? ''
            return (
              <article
                key={item.kind}
                className={`${styles.card} ${styles.schedCard}`}
              >
                <span
                  className={`${styles.topBar} ${barClass}`}
                  aria-hidden="true"
                />
                <div className={styles.depHeader}>
                  <div>
                    <div className={styles.depTitle}>
                      {taskLabel(item.kind)}
                    </div>
                    <div className={styles.depSub}>
                      {item.kind} · v{item.version}
                    </div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={item.enabled}
                    aria-label={`切换 ${taskLabel(item.kind)} 调度`}
                    disabled={!canSchedule || busyKind === item.kind}
                    className={[
                      styles.switch,
                      item.enabled ? styles.switchOn : '',
                    ]
                      .filter(Boolean)
                      .join(' ')}
                    onClick={() => void handleToggle(item)}
                  />
                </div>

                <div className={styles.depHeader}>
                  <span className={styles.schedInterval}>
                    {formatInterval(item.interval_seconds)}
                  </span>
                  <StatusBadge tone={item.enabled ? 'success' : 'neutral'} dot>
                    {item.enabled ? '自动调度中' : '已暂停'}
                  </StatusBadge>
                </div>

                <div className={styles.schedFoot}>
                  <span className={styles.mono}>
                    下次执行：
                    {item.enabled ? formatDateTime(item.next_run_at) : '—'}
                  </span>
                  {canSchedule ? (
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => setEditing(item)}
                    >
                      调整周期
                    </Button>
                  ) : null}
                </div>
              </article>
            )
          })}
        </section>
      )}

      <Drawer
        open={Boolean(editing)}
        title={editing ? taskLabel(editing.kind) : ''}
        subtitle={editing?.kind}
        onClose={() => setEditing(null)}
      >
        {editing ? (
          <ScheduleIntervalForm
            key={`${editing.kind}-${editing.version}`}
            schedule={editing}
            saving={busyKind === editing.kind}
            onSave={(seconds) => void handleSaveInterval(editing, seconds)}
          />
        ) : null}
      </Drawer>
    </PlatformWorkspace>
  )
}
