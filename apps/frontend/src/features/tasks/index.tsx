import { useQuery, useQueryClient } from '@tanstack/react-query'
import { getRouteApi } from '@tanstack/react-router'
import { Play } from 'lucide-react'
import { useRef, useState, type MouseEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import { Button } from '@/components/ui/button'
import { BusinessNumber } from '@/components/ui/entity-id'
import { DataTable } from '@/components/ui/data-table'
import { Dialog, DialogContent } from '@/components/ui/dialog'
import { LoadingState } from '@/components/ui/feedback'
import { AccessDenied, can, usePermissions } from '@/features/auth'

import {
  getSchedules,
  getTasks,
  pageSize,
  taskStatuses,
  useTaskEvents,
  type Schedule,
  type TaskStatus,
} from './api'
import { TaskDetails } from './details'
import { EditSchedule, SubmitTask } from './dialogs'
import { ServiceOverview } from './overview'
import {
  TaskError,
  TaskProgress,
  TaskState,
  useTaskDate,
  useTaskLabel,
} from './presentation'

const route = getRouteApi('/tasks')

type TaskSearch = {
  view?: 'schedules'
  status?: TaskStatus
  number?: string
  schedule?: string
  page?: number
}

export function validateTaskSearch(
  search: Record<string, unknown>,
): TaskSearch {
  return {
    view: search.view === 'schedules' ? ('schedules' as const) : undefined,
    status: taskStatuses.find((status) => status === search.status),
    number:
      typeof search.number === 'string' && search.number.length <= 23
        ? search.number
        : undefined,
    schedule:
      typeof search.schedule === 'string' &&
      /^[\w.-]{1,64}$/.test(search.schedule)
        ? search.schedule
        : undefined,
    page:
      typeof search.page === 'number' &&
      Number.isInteger(search.page) &&
      search.page > 1 &&
      search.page <= 10_000
        ? search.page
        : undefined,
  }
}

type TaskDialog =
  | { mode: 'submit' }
  | { mode: 'detail'; id: string }
  | { mode: 'schedule'; schedule: Schedule }

function TaskCenter() {
  const { t } = useTranslation('tasks')
  const navigate = route.useNavigate()
  const search = route.useSearch()
  const permissions = usePermissions()
  const [dialog, setDialog] = useState<TaskDialog>()
  const trigger = useRef<HTMLButtonElement>(null)
  const submitTrigger = useRef<HTMLButtonElement>(null)
  const client = useQueryClient()
  const connected = useTaskEvents()

  function open(event: MouseEvent<HTMLButtonElement>, value: TaskDialog) {
    trigger.current = event.currentTarget
    setDialog(value)
  }

  return (
    <div className="page page-layout-fluid grid min-w-0 gap-5">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="page-title">{t('title')}</h1>
          <p className="page-description">{t('intro')}</p>
        </div>
        {can(permissions, 'task:submit') && (
          <Button
            ref={submitTrigger}
            onClick={(event) => open(event, { mode: 'submit' })}
          >
            <Play data-icon="inline-start" aria-hidden="true" />
            {t('run')}
          </Button>
        )}
      </header>
      <ServiceOverview connected={connected} />
      {search.view === 'schedules' ? (
        <Schedules
          edit={(event, schedule) =>
            open(event, { mode: 'schedule', schedule })
          }
        />
      ) : (
        <Tasks
          openDetails={(event, id) => open(event, { mode: 'detail', id })}
        />
      )}
      <Dialog
        open={Boolean(dialog)}
        onOpenChange={(open) => {
          if (!open) setDialog(undefined)
        }}
      >
        <DialogContent
          className="max-h-[calc(100svh-2rem)] overflow-y-auto sm:max-w-2xl"
          onCloseAutoFocus={(event) => {
            event.preventDefault()
            if (trigger.current?.isConnected) trigger.current.focus()
            else submitTrigger.current?.focus()
          }}
        >
          {dialog?.mode === 'submit' && (
            <SubmitTask
              queued={(task) => {
                void client.invalidateQueries({
                  queryKey: ['tasks', 'records'],
                })
                void navigate({ search: {} })
                setDialog({ mode: 'detail', id: task.id })
                toast.success(t('taskQueued'))
              }}
            />
          )}
          {dialog?.mode === 'detail' && <TaskDetails id={dialog.id} />}
          {dialog?.mode === 'schedule' && (
            <EditSchedule
              schedule={dialog.schedule}
              saved={() => {
                setDialog(undefined)
                toast.success(t('scheduleSaved'))
              }}
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}

function Tasks({
  openDetails,
}: {
  openDetails: (event: MouseEvent<HTMLButtonElement>, id: string) => void
}) {
  const { t } = useTranslation(['tasks', 'common'])
  const label = useTaskLabel()
  const date = useTaskDate()
  const navigate = route.useNavigate()
  const search = route.useSearch()
  const page = search.page ?? 1
  const offset = (page - 1) * pageSize
  const result = useQuery({
    queryKey: [
      'tasks',
      'records',
      'list',
      search.status,
      search.number,
      search.schedule,
      offset,
    ],
    queryFn: ({ signal }) =>
      getTasks(
        {
          status: search.status,
          business_number: search.number,
          schedule_kind: search.schedule,
          offset,
        },
        signal,
      ),
  })
  const goTo = (value: number) => {
    void navigate({
      search: (previous) => ({
        ...previous,
        page: value > 1 ? value : undefined,
      }),
    })
  }
  const filterBy = (status?: TaskStatus) => {
    void navigate({
      search: (previous) => ({ ...previous, status, page: undefined }),
    })
  }

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <label className="grid gap-1.5 text-sm font-medium">
          {t('statusFilter')}
          <select
            className="role-input"
            value={search.status ?? ''}
            onChange={(event) => {
              filterBy(
                taskStatuses.find((status) => status === event.target.value),
              )
            }}
          >
            <option value="">{t('allStatuses')}</option>
            {taskStatuses.map((status) => (
              <option key={status} value={status}>
                {t(status)}
              </option>
            ))}
          </select>
        </label>
        <label className="grid gap-1.5 text-sm font-medium">
          {t('businessNumber', { ns: 'common' })}
          <input
            type="search"
            className="role-input"
            maxLength={23}
            value={search.number ?? ''}
            onChange={(event) => {
              const number = event.target.value
              void navigate({
                replace: true,
                search: (previous) => ({
                  ...previous,
                  number: number || undefined,
                  page: undefined,
                }),
              })
            }}
          />
        </label>
        {search.schedule && (
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="text-muted-foreground">
              {t('scheduleFilter', { task: label(search.schedule) })}
            </span>
            <Button
              variant="outline"
              size="sm"
              onClick={() =>
                void navigate({
                  search: (previous) => ({
                    ...previous,
                    schedule: undefined,
                    page: undefined,
                  }),
                })
              }
            >
              {t('clearSchedule')}
            </Button>
          </div>
        )}
      </div>
      {result.isPending ? (
        <LoadingState />
      ) : result.isError ? (
        <TaskError error={result.error} />
      ) : (
        <>
          <DataTable
            label={t('executions')}
            rows={result.data.items}
            rowKey={(task) => task.id}
            empty={t('emptyTasks')}
            columns={[
              {
                key: 'business_number',
                label: t('businessNumber', { ns: 'common' }),
                render: (task) => (
                  <BusinessNumber value={task.business_number} />
                ),
              },
              {
                key: 'task',
                label: t('kind'),
                render: (task) => (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="-ml-2"
                    onClick={(event) => openDetails(event, task.id)}
                  >
                    {label(task.kind)}
                  </Button>
                ),
              },
              {
                key: 'status',
                label: t('status'),
                render: (task) => <TaskState value={task.status} />,
              },
              {
                key: 'progress',
                label: t('progress'),
                render: (task) => <TaskProgress value={task.progress} />,
              },
              {
                key: 'trigger',
                label: t('source'),
                render: (task) =>
                  t(task.schedule_kind ? 'scheduled' : 'manual'),
              },
              {
                key: 'created',
                label: t('created'),
                render: (task) => date(task.created_at),
              },
            ]}
          />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-sm text-muted-foreground">
              {t('pagination', { total: result.data.total, page })}
            </span>
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={page === 1}
                onClick={() => goTo(page - 1)}
              >
                {t('previous')}
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={offset + pageSize >= result.data.total}
                onClick={() => goTo(page + 1)}
              >
                {t('next')}
              </Button>
            </div>
          </div>
        </>
      )}
    </>
  )
}

function Schedules({
  edit,
}: {
  edit: (event: MouseEvent<HTMLButtonElement>, schedule: Schedule) => void
}) {
  const { t } = useTranslation('tasks')
  const label = useTaskLabel()
  const date = useTaskDate()
  const permissions = usePermissions()
  const navigate = route.useNavigate()
  const result = useQuery({
    queryKey: ['tasks', 'schedules'],
    queryFn: ({ signal }) => getSchedules(signal),
    refetchInterval: 10_000,
  })
  if (result.isPending) return <LoadingState />
  if (result.isError) return <TaskError error={result.error} />
  return (
    <DataTable
      label={t('schedules')}
      rows={result.data}
      rowKey={(schedule) => schedule.kind}
      empty={t('emptySchedules')}
      columns={[
        { key: 'kind', label: t('kind'), render: (row) => label(row.kind) },
        {
          key: 'enabled',
          label: t('status'),
          render: (row) => t(row.enabled ? 'enabled' : 'disabled'),
        },
        {
          key: 'interval',
          label: t('interval'),
          render: (row) => t('seconds', { value: row.interval_seconds }),
        },
        {
          key: 'next',
          label: t('nextRun'),
          render: (row) => date(row.next_run_at),
        },
        {
          key: 'actions',
          label: t('actions'),
          render: (row) => (
            <div className="flex flex-wrap gap-1">
              <Button
                size="sm"
                variant="ghost"
                onClick={() =>
                  void navigate({ search: { schedule: row.kind } })
                }
              >
                {t('scheduleHistory')}
              </Button>
              {can(permissions, 'task:schedule') && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={(event) => edit(event, row)}
                >
                  {t('editSchedule')}
                </Button>
              )}
            </div>
          ),
        },
      ]}
    />
  )
}

export function TaskPage() {
  return can(usePermissions(), 'task:read') ? <TaskCenter /> : <AccessDenied />
}
