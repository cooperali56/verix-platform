import type { components } from '@/api/generated/schema'
import { apiClient } from '@/shared/api/client'
import { formatShortDateTime } from '@/shared/lib/date-time'

export type Configuration = components['schemas']['Configuration']
export type ConfigKey = components['schemas']['ConfigKey']
export type Definition = components['schemas']['Definition']
export type PublicDefaults = components['schemas']['PublicDefaults']
export type SystemVersion = components['schemas']['SystemVersion']
export type Readiness = components['schemas']['Readiness']
export type EventDetails = components['schemas']['EventDetails']
export type EventOption = components['schemas']['EventOption']
export type AuditPage = components['schemas']['Page_EventDetails_']
export type AuditCategory = components['schemas']['Category']
export type AuditOutcome = components['schemas']['Outcome']
export type TaskSummary = components['schemas']['TaskSummary']
export type TaskPage = components['schemas']['Page_TaskSummary_']
export type TaskDetails = components['schemas']['TaskDetails']
export type TaskType = components['schemas']['TaskType']
export type TaskStatus = components['schemas']['TaskStatus']
export type ScheduleSummary = components['schemas']['ScheduleSummary']
export type ServicesStatus = components['schemas']['ServicesStatus']

export type ConfigChange = string | number | null

export type AuditQuery = {
  category?: AuditCategory
  outcome?: AuditOutcome
  module?: string
  action?: string
  start?: string
  end?: string
  limit: number
  offset: number
}

export const TASK_LABELS: Record<string, string> = {
  'maintenance.sessions': '会话清理',
  'maintenance.password_resets': '密码重置清理',
  'maintenance.audit_retention': '审计保留清理',
  'maintenance.health': '健康检查',
}

export const TASK_STATUS_LABELS: Record<TaskStatus, string> = {
  queued: '排队中',
  running: '运行中',
  cancel_requested: '取消中',
  succeeded: '已完成',
  failed: '失败',
  cancelled: '已取消',
  timed_out: '已超时',
}

export const CONFIG_LABELS: Record<string, string> = {
  platform_name: '平台名称',
  login_attempts: '连续登录失败上限',
  default_theme: '默认主题',
  default_locale: '默认语言',
  default_density: '默认密度',
}

export const CHOICE_LABELS: Record<string, string> = {
  light: '浅色暖瓷',
  dark: '碳墨暗色',
  system: '跟随系统',
  'zh-CN': '简体中文',
  'en-US': 'English',
  auto: '自适应',
  compact: '紧凑',
  standard: '标准',
  comfortable: '舒展',
}

export const AUDIT_CATEGORY_LABELS: Record<AuditCategory, string> = {
  login: '登录',
  operation: '操作',
  security: '安全',
}

export const AUDIT_OUTCOME_LABELS: Record<AuditOutcome, string> = {
  success: '成功',
  failure: '失败',
  denied: '拒绝',
}

export function configuration(signal: AbortSignal): Promise<Configuration> {
  return apiClient.request<Configuration>('/system/configuration', { signal })
}

export function updateConfiguration(
  version: number,
  changes: Record<string, ConfigChange>,
  confirmSecurity: boolean,
): Promise<Configuration> {
  return apiClient.request<Configuration>('/system/configuration', {
    method: 'PUT',
    body: { version, changes, confirm_security: confirmSecurity },
  })
}

export function systemVersion(signal: AbortSignal): Promise<SystemVersion> {
  return apiClient.request<SystemVersion>('/system/version', { signal })
}

export function publicDefaults(signal: AbortSignal): Promise<PublicDefaults> {
  return apiClient.request<PublicDefaults>('/system/defaults', {
    auth: false,
    signal,
  })
}

export function systemHealth(signal: AbortSignal): Promise<Readiness> {
  return apiClient.request<Readiness>('/system/health', { signal })
}

export function auditCatalog(signal: AbortSignal): Promise<EventOption[]> {
  return apiClient.request<EventOption[]>('/audit/catalog', { signal })
}

export function auditEvents(
  query: AuditQuery,
  signal: AbortSignal,
): Promise<AuditPage> {
  const params = new URLSearchParams()
  if (query.category) params.set('category', query.category)
  if (query.outcome) params.set('outcome', query.outcome)
  if (query.module) params.set('module', query.module)
  if (query.action) params.set('action', query.action)
  if (query.start) params.set('start', query.start)
  if (query.end) params.set('end', query.end)
  params.set('limit', String(query.limit))
  params.set('offset', String(query.offset))
  return apiClient.request<AuditPage>(`/audit/events?${params}`, { signal })
}

export function auditEvent(
  id: string,
  signal: AbortSignal,
): Promise<EventDetails> {
  return apiClient.request<EventDetails>(`/audit/events/${id}`, { signal })
}

export function exportAudit(query: AuditQuery): Promise<string> {
  const params = new URLSearchParams()
  if (query.category) params.set('category', query.category)
  if (query.outcome) params.set('outcome', query.outcome)
  if (query.module) params.set('module', query.module)
  if (query.action) params.set('action', query.action)
  if (query.start) params.set('start', query.start)
  if (query.end) params.set('end', query.end)
  return apiClient.request<string>(`/audit/export?${params}`, {
    timeoutMs: 60_000,
  })
}

export function taskCatalog(signal: AbortSignal): Promise<TaskType[]> {
  return apiClient.request<TaskType[]>('/tasks/catalog', { signal })
}

export function submitTask(kind: string): Promise<TaskSummary> {
  return apiClient.request<TaskSummary>('/tasks', {
    method: 'POST',
    body: { kind },
  })
}

export function taskList(
  query: {
    status?: TaskStatus
    limit: number
    offset: number
    scheduleKind?: string
  },
  signal: AbortSignal,
): Promise<TaskPage> {
  const params = new URLSearchParams()
  if (query.status) params.set('status', query.status)
  if (query.scheduleKind) params.set('schedule_kind', query.scheduleKind)
  params.set('limit', String(query.limit))
  params.set('offset', String(query.offset))
  return apiClient.request<TaskPage>(`/tasks?${params}`, { signal })
}

export function taskDetails(
  id: string,
  signal: AbortSignal,
): Promise<TaskDetails> {
  return apiClient.request<TaskDetails>(`/tasks/${id}`, { signal })
}

export function cancelTask(id: string): Promise<TaskSummary> {
  return apiClient.request<TaskSummary>(`/tasks/${id}/cancel`, {
    method: 'POST',
  })
}

export function retryTask(id: string): Promise<TaskSummary> {
  return apiClient.request<TaskSummary>(`/tasks/${id}/retry`, {
    method: 'POST',
  })
}

export function schedules(signal: AbortSignal): Promise<ScheduleSummary[]> {
  return apiClient.request<ScheduleSummary[]>('/tasks/schedules', { signal })
}

export function updateSchedule(
  kind: string,
  input: { enabled: boolean; interval_seconds: number; version: number },
): Promise<ScheduleSummary> {
  return apiClient.request<ScheduleSummary>(`/tasks/schedules/${kind}`, {
    method: 'PUT',
    body: input,
  })
}

export function servicesStatus(signal: AbortSignal): Promise<ServicesStatus> {
  return apiClient.request<ServicesStatus>('/tasks/status', { signal })
}

export function taskLabel(kind: string): string {
  return TASK_LABELS[kind] ?? kind
}

export function formatInterval(seconds: number): string {
  if (seconds < 60) return `每 ${seconds} 秒`
  if (seconds < 3600) return `每 ${Math.round(seconds / 60)} 分钟`
  if (seconds < 86400) return `每 ${Math.round(seconds / 3600)} 小时`
  return `每 ${Math.round(seconds / 86400)} 天`
}

export function formatDateTime(value: string | null | undefined): string {
  if (!value) return '—'
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? value : formatShortDateTime(date)
}
