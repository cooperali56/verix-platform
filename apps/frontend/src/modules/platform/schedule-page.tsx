import { RefreshCw, X } from 'lucide-react'
import { useState, type FormEvent } from 'react'

import {
  Button,
  ConfirmDialog,
  DataTable,
  DataToolbar,
  Drawer,
  EmptyState,
  ErrorState,
  FormField,
  Input,
  PageSection,
  RowActionMenu,
  StatusBadge,
  Surface,
  useToast,
  type DataColumn,
  type RowAction,
} from '@/design-system'
import { hasPermission, useAuth } from '@/modules/auth'
import { isApiError } from '@/shared/api'
import { useApiResource } from '@/shared/hooks/use-api-resource'
import { useUnsavedChanges } from '@/shared/lib/use-unsaved-changes'

import {
  schedules,
  taskLabel,
  updateSchedule,
  type ScheduleSummary,
} from './api'
import styles from './platform-settings.module.css'

type ConfirmState = {
  kind: string
  next: boolean
  interval: number
  version: number
} | null

export function SchedulePage() {
  const { state } = useAuth()
  const { toast } = useToast()
  const user = state.status === 'authenticated' ? state.user : null
  const canEdit = hasPermission(user, 'task:schedule')
  const items = useApiResource('platform-schedules', schedules)
  const [editing, setEditing] = useState<ScheduleSummary | null>(null)
  const [selected, setSelected] = useState<ScheduleSummary | null>(null)
  const [confirm, setConfirm] = useState<ConfirmState>(null)
  const [loading, setLoading] = useState(false)

  async function toggle() {
    if (!confirm || loading) return
    setLoading(true)
    try {
      const updated = await updateSchedule(confirm.kind, {
        enabled: confirm.next,
        interval_seconds: confirm.interval,
        version: confirm.version,
      })
      setSelected(updated)
      toast({ tone: 'success', title: '调度状态已更新' })
      setConfirm(null)
      items.reload()
    } catch (caught) {
      toast({
        tone: 'danger',
        title: '调度更新失败',
        description: isApiError(caught) ? caught.message : '请稍后重试。',
      })
    } finally {
      setLoading(false)
    }
  }

  const columns: DataColumn<ScheduleSummary>[] = [
    {
      id: 'kind',
      header: '调度任务',
      width: '36%',
      cell: (row) => <strong>{taskLabel(row.kind)}</strong>,
    },
    {
      id: 'status',
      header: '状态',
      width: '90px',
      cell: (row) => (
        <StatusBadge tone={row.enabled ? 'success' : 'neutral'}>
          {row.enabled ? '启用' : '已停用'}
        </StatusBadge>
      ),
    },
    {
      id: 'interval',
      header: '间隔',
      width: '120px',
      cell: (row) => formatInterval(row.interval_seconds),
    },
    {
      id: 'next',
      header: '下次运行',
      width: '150px',
      cell: (row) => (
        <span className={styles.mono}>{formatTime(row.next_run_at)}</span>
      ),
    },
    {
      id: 'actions',
      header: '操作',
      width: '52px',
      cell: (row) => (
        <RowActionMenu
          label={`${taskLabel(row.kind)} 操作`}
          actions={actions(row)}
        />
      ),
    },
  ]

  function actions(row: ScheduleSummary): RowAction[] {
    const result: RowAction[] = [
      { id: 'detail', label: '查看调度', onSelect: () => setSelected(row) },
    ]
    if (canEdit) {
      result.push(
        { id: 'edit', label: '编辑间隔', onSelect: () => setEditing(row) },
        {
          id: 'toggle',
          label: row.enabled ? '停用调度' : '启用调度',
          tone: row.enabled ? 'danger' : 'default',
          onSelect: () =>
            setConfirm({
              kind: row.kind,
              next: !row.enabled,
              interval: row.interval_seconds,
              version: row.version,
            }),
        },
      )
    }
    return result
  }

  return (
    <>
      <div className={styles.dataLayout}>
        <Surface className={styles.panel}>
          <PageSection title="已注册调度">
            <DataToolbar
              actions={
                <Button
                  variant="ghost"
                  size="sm"
                  leadingIcon={RefreshCw}
                  onClick={() => items.reload()}
                >
                  刷新
                </Button>
              }
            />
            {items.status === 'error' ? (
              isApiError(items.error) && items.error.status === 403 ? (
                <EmptyState
                  size="compact"
                  title="无权限查看调度"
                  description="当前账号缺少 task:read 权限。"
                />
              ) : (
                <ErrorState
                  title="调度列表加载失败"
                  description={items.error.message}
                  onRetry={items.reload}
                />
              )
            ) : (
              <DataTable
                columns={columns}
                rows={items.status === 'success' ? items.data : []}
                rowKey={(row) => row.kind}
                selectedKey={selected?.kind}
                onRowSelect={setSelected}
                caption="平台调度列表"
                loading={items.status === 'loading'}
                emptyTitle="暂无平台调度"
                emptyDescription="当前没有已注册的维护调度。"
              />
            )}
          </PageSection>
        </Surface>
        <aside className={styles.inspectorPanel} aria-label="调度详情">
          <div className={styles.inspectorHead}>
            <h2>调度详情</h2>
            {selected ? (
              <button
                type="button"
                className={styles.inspectorClose}
                onClick={() => setSelected(null)}
                aria-label="关闭详情"
              >
                <X size={16} aria-hidden="true" />
              </button>
            ) : null}
          </div>
          <div className={styles.inspectorBody}>
            {selected ? (
              <ScheduleDetailPanel
                item={selected}
                canEdit={canEdit}
                onEdit={() => setEditing(selected)}
                onToggle={() =>
                  setConfirm({
                    kind: selected.kind,
                    next: !selected.enabled,
                    interval: selected.interval_seconds,
                    version: selected.version,
                  })
                }
              />
            ) : (
              <p className={styles.inspectorEmpty}>选择一条调度查看详情。</p>
            )}
          </div>
        </aside>
      </div>
      {editing ? (
        <ScheduleEditor
          item={editing}
          canEdit={canEdit}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null)
            items.reload()
          }}
        />
      ) : null}
      <ConfirmDialog
        open={Boolean(confirm)}
        title={confirm?.next ? '启用调度' : '停用调度'}
        description={
          confirm
            ? `确认${confirm.next ? '启用' : '停用'}「${taskLabel(confirm.kind)}」的调度？操作会写入审计。`
            : ''
        }
        confirmLabel="确认"
        tone={confirm?.next ? 'default' : 'danger'}
        loading={loading}
        onClose={() => {
          if (!loading) setConfirm(null)
        }}
        onConfirm={toggle}
      />
    </>
  )
}

function ScheduleDetailPanel({
  item,
  canEdit,
  onEdit,
  onToggle,
}: {
  item: ScheduleSummary
  canEdit: boolean
  onEdit: () => void
  onToggle: () => void
}) {
  return (
    <div className={styles.detail}>
      <dl>
        <div>
          <dt>任务</dt>
          <dd>{taskLabel(item.kind)}</dd>
        </div>
        <div>
          <dt>调度标识</dt>
          <dd className={styles.mono}>{item.kind}</dd>
        </div>
        <div>
          <dt>状态</dt>
          <dd>
            <StatusBadge tone={item.enabled ? 'success' : 'neutral'}>
              {item.enabled ? '启用' : '已停用'}
            </StatusBadge>
          </dd>
        </div>
        <div>
          <dt>间隔</dt>
          <dd>{formatInterval(item.interval_seconds)}</dd>
        </div>
        <div>
          <dt>下次运行</dt>
          <dd>{formatTime(item.next_run_at)}</dd>
        </div>
        <div>
          <dt>配置版本</dt>
          <dd>{item.version}</dd>
        </div>
      </dl>
      {canEdit ? (
        <div className={styles.actions}>
          <Button variant="secondary" size="sm" onClick={onEdit}>
            编辑间隔
          </Button>
          <Button
            variant={item.enabled ? 'danger' : 'primary'}
            size="sm"
            onClick={onToggle}
          >
            {item.enabled ? '停用调度' : '启用调度'}
          </Button>
        </div>
      ) : null}
    </div>
  )
}

function ScheduleEditor({
  item,
  canEdit,
  onClose,
  onSaved,
}: {
  item: ScheduleSummary
  canEdit: boolean
  onClose: () => void
  onSaved: () => void
}) {
  const { toast } = useToast()
  const [interval, setIntervalValue] = useState(String(item.interval_seconds))
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  useUnsavedChanges(interval !== String(item.interval_seconds))
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!canEdit || saving) return
    const seconds = Number(interval)
    if (!Number.isInteger(seconds) || seconds < 60 || seconds > 2592000) {
      setError('间隔必须是 60–2592000 秒之间的整数。')
      return
    }
    setSaving(true)
    setError(null)
    try {
      await updateSchedule(item.kind, {
        enabled: item.enabled,
        interval_seconds: seconds,
        version: item.version,
      })
      toast({ tone: 'success', title: '调度间隔已保存' })
      onSaved()
    } catch (caught) {
      setError(
        isApiError(caught) && caught.status === 409
          ? '调度已被其他人更新，请刷新后重试。'
          : isApiError(caught)
            ? caught.message
            : '调度保存失败。',
      )
    } finally {
      setSaving(false)
    }
  }
  return (
    <Drawer
      open
      onClose={onClose}
      title="调度配置"
      description={taskLabel(item.kind)}
      footer={
        canEdit ? (
          <>
            <Button variant="secondary" onClick={onClose} disabled={saving}>
              取消
            </Button>
            <Button type="submit" form="schedule-form" loading={saving}>
              保存
            </Button>
          </>
        ) : (
          <Button variant="secondary" onClick={onClose}>
            关闭
          </Button>
        )
      }
    >
      <form id="schedule-form" className={styles.form} onSubmit={submit}>
        <dl className={styles.detail}>
          <div>
            <dt>当前状态</dt>
            <dd>{item.enabled ? '启用' : '已停用'}</dd>
          </div>
          <div>
            <dt>当前间隔</dt>
            <dd>{formatInterval(item.interval_seconds)}</dd>
          </div>
          <div>
            <dt>下次运行</dt>
            <dd>{formatTime(item.next_run_at)}</dd>
          </div>
        </dl>
        <FormField
          id="schedule-interval"
          label="运行间隔（秒）"
          required
          hint="60–2592000 秒；保存后由后端重新计算下次运行时间。"
        >
          <Input
            id="schedule-interval"
            type="number"
            value={interval}
            min={60}
            max={2592000}
            disabled={!canEdit || saving}
            onChange={(event) => setIntervalValue(event.target.value)}
          />
        </FormField>
        {error ? <ErrorState title="无法保存调度" description={error} /> : null}
        {!canEdit ? (
          <p className={styles.muted}>
            当前账号只有查看权限，没有 task:schedule。
          </p>
        ) : null}
      </form>
    </Drawer>
  )
}

function formatInterval(seconds: number): string {
  if (seconds % 3600 === 0) return `${seconds / 3600} 小时`
  if (seconds % 60 === 0) return `${seconds / 60} 分钟`
  return `${seconds} 秒`
}
function formatTime(value: string | null): string {
  if (!value) return '—'
  return new Intl.DateTimeFormat('zh-CN', {
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(value))
}
