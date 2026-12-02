import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import { Button } from '@/components/ui/button'
import { BusinessNumber, TechnicalID } from '@/components/ui/entity-id'
import { DataTable } from '@/components/ui/data-table'
import { DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { LoadingState } from '@/components/ui/feedback'
import { can, usePermissions } from '@/features/auth'

import { getTask, updateTask, type TaskDetail } from './api'
import {
  TaskError,
  TaskProgress,
  TaskState,
  useTaskDate,
  useTaskLabel,
} from './presentation'

export function TaskDetails({ id }: { id: string }) {
  const { t } = useTranslation('tasks')
  const query = useQuery({
    queryKey: ['tasks', 'records', 'detail', id],
    queryFn: ({ signal }) => getTask(id, signal),
  })

  return (
    <>
      <DialogTitle>{t('detail')}</DialogTitle>
      <DialogDescription className="sr-only">
        {t('detailDescription')}
      </DialogDescription>
      {query.isPending ? (
        <LoadingState />
      ) : query.isError ? (
        <TaskError error={query.error} />
      ) : (
        <Execution task={query.data} />
      )}
    </>
  )
}

const resultFields = ['removed', 'postgres', 'redis', 'rabbitmq'] as const
const errors = [
  'task_timeout',
  'execution_failed',
  'worker_lost',
  'dependency_unavailable',
] as const

function Execution({ task }: { task: TaskDetail }) {
  const { t } = useTranslation(['tasks', 'common'])
  const permissions = usePermissions()
  const label = useTaskLabel()
  const date = useTaskDate()
  const client = useQueryClient()
  const [confirming, setConfirming] = useState(false)
  const action = useMutation({
    mutationFn: (type: 'cancel' | 'retry') => updateTask(task.id, type),
    onSettled: () =>
      client.invalidateQueries({ queryKey: ['tasks', 'records'] }),
    onSuccess: () => setConfirming(false),
  })
  const canCancel =
    can(permissions, 'task:cancel') &&
    (task.status === 'queued' || task.status === 'running')
  const canRetry =
    can(permissions, 'task:retry') &&
    ['failed', 'timed_out', 'cancelled'].includes(task.status)
  const facts = [
    [t('source'), t(task.schedule_kind ? 'scheduled' : 'manual')],
    [t('created'), date(task.created_at)],
    [t('updated'), date(task.updated_at)],
    ...(task.actor_id ? [[t('actor'), task.actor_id]] : []),
    ...(task.cancel_requested_at
      ? [[t('cancelRequestedAt'), date(task.cancel_requested_at)]]
      : []),
  ]
  const errorText = (code: string | null) => {
    if (!code) return t('missing')
    return t(errors.find((item) => item === code) ?? 'unknownReason')
  }
  return (
    <div className="grid min-w-0 gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="grid gap-2">
          <h3 className="font-semibold">{label(task.kind)}</h3>
          <div>
            <TaskState value={task.status} />
          </div>
        </div>
        <TaskProgress value={task.progress} />
      </div>
      <div>
        <BusinessNumber value={task.business_number} />
        <TechnicalID value={task.id} />
      </div>
      <dl className="grid gap-3 text-sm sm:grid-cols-2">
        {facts.map(([name, value]) => (
          <div key={name} className="min-w-0">
            <dt className="text-muted-foreground">{name}</dt>
            <dd className="wrap-break-word">{value}</dd>
          </div>
        ))}
      </dl>
      {task.error_code && (
        <TaskErrorMessage message={errorText(task.error_code)} />
      )}
      {task.result && (
        <section className="grid gap-2">
          <h3 className="font-medium">{t('output')}</h3>
          <dl className="grid grid-cols-2 gap-2 rounded-md border bg-card p-3 text-sm">
            {resultFields.map((field) => {
              const value = task.result?.[field]
              if (value === undefined) return null
              return (
                <div key={field}>
                  <dt className="text-muted-foreground">{t(field)}</dt>
                  <dd>
                    {typeof value === 'boolean'
                      ? t(value ? 'available' : 'unavailable')
                      : value}
                  </dd>
                </div>
              )
            })}
          </dl>
        </section>
      )}
      <section className="grid min-w-0 gap-2">
        <h3 className="font-medium">{t('attempts')}</h3>
        <DataTable
          label={t('attempts')}
          rows={task.attempts}
          rowKey={(attempt) => String(attempt.number)}
          empty={t('emptyAttempts')}
          columns={[
            { key: 'number', label: t('attempt'), render: (row) => row.number },
            {
              key: 'status',
              label: t('status'),
              render: (row) => <TaskState value={row.status} />,
            },
            {
              key: 'started',
              label: t('started'),
              render: (row) => date(row.started_at),
            },
            {
              key: 'finished',
              label: t('finished'),
              render: (row) => date(row.finished_at),
            },
            {
              key: 'reason',
              label: t('reason'),
              render: (row) => errorText(row.error_code),
            },
          ]}
        />
      </section>
      {action.isError && <TaskError error={action.error} />}
      {confirming && canCancel ? (
        <div className="grid gap-2 rounded-md border p-3">
          <p className="font-medium">{t('confirmCancel')}</p>
          <p className="text-sm text-muted-foreground">{t('cancelHint')}</p>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="destructive"
              disabled={action.isPending}
              onClick={() => action.mutate('cancel')}
            >
              {t('cancel')}
            </Button>
            <Button
              variant="outline"
              disabled={action.isPending}
              onClick={() => setConfirming(false)}
            >
              {t('common:cancel')}
            </Button>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap justify-end gap-2">
          {canCancel && (
            <Button variant="outline" onClick={() => setConfirming(true)}>
              {t('cancel')}
            </Button>
          )}
          {canRetry && (
            <Button
              disabled={action.isPending}
              onClick={() => action.mutate('retry')}
            >
              {t('retry')}
            </Button>
          )}
        </div>
      )}
    </div>
  )
}

function TaskErrorMessage({ message }: { message: string }) {
  const { t } = useTranslation('tasks')
  return (
    <div className="rounded-md border bg-card p-3 text-sm">
      <h3 className="font-medium text-destructive">{t('reason')}</h3>
      <p className="text-muted-foreground">{message}</p>
    </div>
  )
}
