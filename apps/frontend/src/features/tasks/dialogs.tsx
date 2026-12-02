import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { Button } from '@/components/ui/button'
import { DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { EmptyState, LoadingState } from '@/components/ui/feedback'

import {
  getCatalog,
  queueTask,
  updateSchedule,
  type Schedule,
  type Task,
} from './api'
import { TaskError, useTaskLabel } from './presentation'

export function SubmitTask({ queued }: { queued: (task: Task) => void }) {
  const { t } = useTranslation('tasks')
  const label = useTaskLabel()
  const [kind, setKind] = useState('')
  const key = useRef<string | undefined>(undefined)
  const catalog = useQuery({
    queryKey: ['tasks', 'catalog'],
    queryFn: ({ signal }) => getCatalog(signal),
  })
  const currentKind = kind || catalog.data?.[0]?.kind || ''
  const submit = useMutation({
    mutationFn: () => {
      key.current ??= crypto.randomUUID()
      return queueTask(currentKind, key.current)
    },
    onSuccess: queued,
  })
  return (
    <>
      <DialogTitle>{t('run')}</DialogTitle>
      <DialogDescription>{t('chooseTask')}</DialogDescription>
      {catalog.isPending ? (
        <LoadingState />
      ) : catalog.isError ? (
        <TaskError error={catalog.error} />
      ) : catalog.data.length === 0 ? (
        <EmptyState description={t('emptyCatalog')} />
      ) : (
        <form
          className="grid gap-4"
          onSubmit={(event) => {
            event.preventDefault()
            submit.mutate()
          }}
        >
          <label className="grid gap-1.5 text-sm font-medium">
            {t('kind')}
            <select
              className="role-input"
              value={currentKind}
              disabled={submit.isPending}
              onChange={(event) => {
                key.current = undefined
                setKind(event.target.value)
                submit.reset()
              }}
            >
              {catalog.data.map((item) => (
                <option key={item.kind} value={item.kind}>
                  {label(item.kind)}
                </option>
              ))}
            </select>
          </label>
          {submit.isError && <TaskError error={submit.error} />}
          <Button
            type="submit"
            className="justify-self-end"
            disabled={submit.isPending}
          >
            {t('submit')}
          </Button>
        </form>
      )}
    </>
  )
}

export function EditSchedule({
  schedule,
  saved,
}: {
  schedule: Schedule
  saved: () => void
}) {
  const { t } = useTranslation('tasks')
  const label = useTaskLabel()
  const client = useQueryClient()
  const update = useMutation({
    mutationFn: (values: { enabled: boolean; interval_seconds: number }) =>
      updateSchedule(schedule.kind, { ...values, version: schedule.version }),
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: ['tasks', 'schedules'] })
      saved()
    },
  })
  return (
    <>
      <DialogTitle>{t('editSchedule')}</DialogTitle>
      <DialogDescription>{t('scheduleHint')}</DialogDescription>
      <form
        className="grid gap-4"
        onSubmit={(event) => {
          event.preventDefault()
          const data = new FormData(event.currentTarget)
          update.mutate({
            enabled: data.has('enabled'),
            interval_seconds: Number(data.get('interval')),
          })
        }}
      >
        <p className="font-medium">{label(schedule.kind)}</p>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            name="enabled"
            className="size-4 accent-primary"
            defaultChecked={schedule.enabled}
            disabled={update.isPending}
          />
          {t('enabled')}
        </label>
        <label className="grid gap-1.5 text-sm font-medium">
          {t('intervalSeconds')}
          <input
            className="role-input"
            type="number"
            name="interval"
            min={60}
            max={2_592_000}
            step={1}
            defaultValue={schedule.interval_seconds}
            required
            disabled={update.isPending}
          />
        </label>
        {update.isError && <TaskError error={update.error} />}
        <Button
          className="justify-self-end"
          type="submit"
          disabled={update.isPending}
        >
          {t('saveSchedule')}
        </Button>
      </form>
    </>
  )
}
