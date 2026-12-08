import type { components } from '@/api/generated/schema'
import type { StatusTone } from '@/design-system'
import { apiClient } from '@/shared/api'

export type Project = components['schemas']['Project']
export type TaskSummary = components['schemas']['TaskSummary']
export type TaskPage = components['schemas']['Page_TaskSummary_']
export type TaskStatus = TaskSummary['status']
export type Readiness = components['schemas']['Readiness']
export type AuditEvent = components['schemas']['EventDetails']
export type AuditPage = components['schemas']['Page_EventDetails_']
export type AuditCategory = components['schemas']['Category']

export const ACTIVE_TASK_STATUSES: ReadonlySet<TaskStatus> = new Set([
  'queued',
  'running',
  'cancel_requested',
])

export const TASK_STATUS_LABELS: Record<TaskStatus, string> = {
  queued: '排队中',
  running: '运行中',
  cancel_requested: '取消中',
  succeeded: '已完成',
  failed: '失败',
  cancelled: '已取消',
  timed_out: '已超时',
}

export const TASK_STATUS_TONES: Record<TaskStatus, StatusTone> = {
  queued: 'neutral',
  running: 'running',
  cancel_requested: 'warning',
  succeeded: 'success',
  failed: 'failure',
  cancelled: 'neutral',
  timed_out: 'failure',
}

export const TASK_KIND_LABELS: Record<string, string> = {
  'maintenance.sessions': '会话清理',
  'maintenance.password_resets': '密码重置清理',
  'maintenance.audit_retention': '审计保留清理',
  'maintenance.health': '健康检查',
}

export function listProjects(signal: AbortSignal): Promise<Project[]> {
  return apiClient.request<Project[]>('/projects', { signal })
}

export function listTasks(signal: AbortSignal): Promise<TaskPage> {
  return apiClient.request<TaskPage>('/tasks?limit=100', { signal })
}

export function systemHealth(signal: AbortSignal): Promise<Readiness> {
  return apiClient.request<Readiness>('/system/health', { signal })
}

export function latestAuditEvents(
  category: AuditCategory | undefined,
  limit: number,
  signal: AbortSignal,
): Promise<AuditPage> {
  const params = new URLSearchParams()
  if (category) params.set('category', category)
  params.set('limit', String(limit))
  params.set('offset', '0')
  return apiClient.request<AuditPage>(`/audit/events?${params.toString()}`, {
    signal,
  })
}

export function taskKindLabel(kind: string): string {
  return TASK_KIND_LABELS[kind] ?? kind
}

export function formatDateTime(value: string): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return new Intl.DateTimeFormat('zh-CN', {
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date)
}
