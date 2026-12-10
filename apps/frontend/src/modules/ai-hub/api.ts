import type { components } from '@/api/generated/schema'
import { apiClient } from '@/shared/api'

export type AiProject = components['schemas']['Project']
export type AiAsset = components['schemas']['Asset']
export type AiRun = components['schemas']['Run']

/**
 * The Builder workspace endpoints return an untyped dict in OpenAPI, so this
 * narrow type mirrors the fields actually returned by `_workspace_dto`.
 */
export type AiBuilderWorkspace = {
  workspace_id: string
  business_number: string
  project_id: string
  owner_id: string
  name: string
  description: string | null
  status: string
  created_at: string
  updated_at: string
  archived_at: string | null
}

/**
 * Capability discovery is intentionally not wired to a best-effort endpoint.
 * The current backend exposes create/detail/publish only; there is no
 * authorized published-capability list or version listing to consume yet.
 */
export const CAPABILITY_DISCOVERY_GAP = {
  title: '能力目录接口尚未接入',
  description:
    '当前后端只提供 Capability 创建、详情和发布接口，缺少已发布能力列表及正式版本查询。本页不会用示例能力冒充真实能力。',
  requirement: '待后端提供已发布且已授权的 Capability 列表及版本信息后开放。',
} as const

function projectQuery(projectId: string): string {
  return `?project_id=${encodeURIComponent(projectId)}`
}

export function listAiProjects(signal: AbortSignal): Promise<AiProject[]> {
  return apiClient.request<AiProject[]>('/projects', { signal })
}

export function listBuilderWorkspaces(
  projectId: string,
  signal: AbortSignal,
): Promise<AiBuilderWorkspace[]> {
  return apiClient.request<AiBuilderWorkspace[]>(
    `/ai/builder/workspaces${projectQuery(projectId)}`,
    { signal },
  )
}

export function listAiRuns(
  projectId: string,
  signal: AbortSignal,
): Promise<AiRun[]> {
  return apiClient.request<AiRun[]>(`/ai/runs${projectQuery(projectId)}`, {
    signal,
  })
}

export function listAiAssets(
  projectId: string,
  signal: AbortSignal,
): Promise<AiAsset[]> {
  return apiClient.request<AiAsset[]>(`/ai/assets${projectQuery(projectId)}`, {
    signal,
  })
}
