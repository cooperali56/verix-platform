import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useState } from 'react'

import { apiClient } from '@/api/client'
import { subscribeToEvents } from '@/api/events'
import type { components, paths } from '@/api/generated/schema'

export const taskStatuses = [
  'queued',
  'running',
  'cancel_requested',
  'succeeded',
  'failed',
  'cancelled',
  'timed_out',
] as const satisfies readonly TaskStatus[]
type Schema = components['schemas']
export type TaskStatus = Schema['TaskStatus']
export type Task = Schema['TaskSummary']
export type TaskDetail = Schema['TaskDetails']
export type Schedule = Schema['ScheduleSummary']
type ListQuery = NonNullable<
  paths['/api/v1/tasks']['get']['parameters']['query']
>

export const pageSize = 20

export async function getTasks(params: ListQuery, signal: AbortSignal) {
  return (
    await apiClient.get<Schema['Page_TaskSummary_']>('/tasks', {
      params: { ...params, limit: pageSize },
      signal,
    })
  ).data
}

export async function getTask(id: string, signal: AbortSignal) {
  return (await apiClient.get<TaskDetail>(`/tasks/${id}`, { signal })).data
}

export async function getSchedules(signal: AbortSignal) {
  return (await apiClient.get<Schedule[]>('/tasks/schedules', { signal })).data
}

export async function getCatalog(signal: AbortSignal) {
  return (
    await apiClient.get<Schema['TaskType'][]>('/tasks/catalog', {
      signal,
    })
  ).data
}

export async function getServices(signal: AbortSignal) {
  return (
    await apiClient.get<Schema['ServicesStatus']>('/tasks/status', { signal })
  ).data
}

export async function queueTask(kind: string, key: string) {
  return (
    await apiClient.post<Task>(
      '/tasks',
      { kind },
      { headers: { 'Idempotency-Key': key } },
    )
  ).data
}

export async function updateTask(id: string, action: 'cancel' | 'retry') {
  return (await apiClient.post<Task>(`/tasks/${id}/${action}`)).data
}

export async function updateSchedule(
  kind: string,
  values: Schema['ScheduleUpdate'],
) {
  return (await apiClient.put<Schedule>(`/tasks/schedules/${kind}`, values))
    .data
}

function readRevision(data: string) {
  try {
    const message: unknown = JSON.parse(data)
    if (
      message &&
      typeof message === 'object' &&
      'revision' in message &&
      typeof message.revision === 'string'
    )
      return message.revision
  } catch {
    return undefined
  }
}

export function useTaskEvents() {
  const client = useQueryClient()
  const [connected, setConnected] = useState(false)

  useEffect(() => {
    let revision: string | undefined
    return subscribeToEvents('/tasks/events', {
      onMessage(data) {
        const next = readRevision(data)
        if (next === undefined || next === revision) return
        revision = next
        setConnected(true)
        void client.invalidateQueries({
          predicate: ({ queryKey }) =>
            queryKey[0] === 'tasks' &&
            (queryKey[1] === 'records' || queryKey[1] === 'schedules'),
        })
      },
      onDisconnect() {
        revision = undefined
        setConnected(false)
      },
    })
  }, [client])

  return connected
}
