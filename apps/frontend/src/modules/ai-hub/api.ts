import type { components } from '@/api/generated/schema'
import { apiClient } from '@/shared/api/client'

export type AiProject = components['schemas']['Project']
export type AiAsset = components['schemas']['Asset']
export type AiResource = components['schemas']['Resource']
export type AiRun = components['schemas']['Run']

export type ResourceTestResult = {
  ok?: boolean
  status?: string
  latency_ms?: number
  message?: string
  [key: string]: unknown
}

export type GlobalAiSnapshot = {
  defaultProjectId: string | null
  models: AiResource[]
  assets: AiAsset[]
  runs: AiRun[]
}

export type AssetKind = 'agent' | 'workflow' | 'skill' | 'tool'

export const ASSET_KIND_LABELS: Record<AssetKind, string> = {
  agent: '智能体',
  workflow: '工作流',
  skill: '技能',
  tool: '工具',
}

export function normalizeAssetKind(type: string): AssetKind {
  const lower = type.toLowerCase()
  if (lower.includes('workflow')) return 'workflow'
  if (lower.includes('skill')) return 'skill'
  if (lower.includes('tool')) return 'tool'
  return 'agent'
}

export function runStatusLabel(status: string): string {
  const map: Record<string, string> = {
    queued: '排队中',
    running: '运行中',
    succeeded: '通过',
    completed: '通过',
    failed: '失败',
    cancelled: '已取消',
    timed_out: '已超时',
  }
  return map[status.toLowerCase()] ?? status
}

export function isRunSuccess(status: string): boolean {
  const lower = status.toLowerCase()
  return lower === 'succeeded' || lower === 'completed'
}

export function isRunFailure(status: string): boolean {
  const lower = status.toLowerCase()
  return lower === 'failed' || lower === 'timed_out'
}

function projectQuery(projectId: string): string {
  return `?project_id=${encodeURIComponent(projectId)}`
}

export function listProjects(signal: AbortSignal): Promise<AiProject[]> {
  return apiClient.request<AiProject[]>('/projects', { signal })
}

export function listModelResources(
  projectId: string,
  signal: AbortSignal,
): Promise<AiResource[]> {
  return apiClient.request<AiResource[]>(
    `/ai/resources${projectQuery(projectId)}&type=model_provider`,
    { signal },
  )
}

export function createModelResource(input: {
  project_id: string
  name: string
  description?: string | null
  config: Record<string, unknown>
}): Promise<AiResource> {
  return apiClient.request<AiResource>('/ai/resources', {
    method: 'POST',
    body: {
      project_id: input.project_id,
      type: 'model_provider',
      name: input.name,
      description: input.description ?? null,
      config: input.config,
    },
  })
}

export async function testModelResource(
  projectId: string,
  resourceId: string,
): Promise<ResourceTestResult & { measured_ms: number }> {
  const started = Date.now()
  const result = await apiClient.request<ResourceTestResult>(
    `/ai/resources/${resourceId}/test${projectQuery(projectId)}`,
    { method: 'POST' },
  )
  const measured_ms =
    typeof result.latency_ms === 'number'
      ? Math.round(result.latency_ms)
      : Math.max(1, Date.now() - started)
  return { ...result, measured_ms }
}

export function listAssets(
  projectId: string,
  signal: AbortSignal,
): Promise<AiAsset[]> {
  return apiClient.request<AiAsset[]>(`/ai/assets${projectQuery(projectId)}`, {
    signal,
  })
}

export function listRuns(
  projectId: string,
  signal: AbortSignal,
): Promise<AiRun[]> {
  return apiClient.request<AiRun[]>(`/ai/runs${projectQuery(projectId)}`, {
    signal,
  })
}

/**
 * Aggregate AI resources, assets, and runs globally across all visible
 * projects so AI Hub presents a clean global perspective without exposing
 * project-level filtering chrome.
 */
export async function loadGlobalAiSnapshot(
  options: {
    canReadResources: boolean
    canReadAssets: boolean
    canReadRuns: boolean
  },
  signal: AbortSignal,
): Promise<GlobalAiSnapshot> {
  const projects = await listProjects(signal).catch(() => [])
  const projectIds = projects.map((project) => project.id)
  if (projectIds.length === 0) {
    return {
      defaultProjectId: null,
      models: [],
      assets: [],
      runs: [],
    }
  }

  const [modelGroups, assetGroups, runGroups] = await Promise.all([
    options.canReadResources
      ? Promise.all(
          projectIds.map((pid) =>
            listModelResources(pid, signal).catch(() => []),
          ),
        )
      : Promise.resolve<AiResource[][]>([]),
    options.canReadAssets
      ? Promise.all(
          projectIds.map((pid) => listAssets(pid, signal).catch(() => [])),
        )
      : Promise.resolve<AiAsset[][]>([]),
    options.canReadRuns
      ? Promise.all(
          projectIds.map((pid) => listRuns(pid, signal).catch(() => [])),
        )
      : Promise.resolve<AiRun[][]>([]),
  ])

  const sortByUpdated = <T extends { updated_at: string }>(items: T[]): T[] =>
    [...items].sort((a, b) => b.updated_at.localeCompare(a.updated_at))

  return {
    defaultProjectId: projectIds[0] ?? null,
    models: sortByUpdated(modelGroups.flat()),
    assets: sortByUpdated(assetGroups.flat()),
    runs: sortByUpdated(runGroups.flat()),
  }
}

export function readResourceModelName(resource: AiResource): string {
  const cfg = resource.config
  if (typeof cfg.model === 'string' && cfg.model.trim()) return cfg.model
  if (typeof cfg.model_name === 'string' && cfg.model_name.trim()) {
    return cfg.model_name
  }
  return resource.name
}

export function readResourceProvider(resource: AiResource): string {
  const cfg = resource.config
  if (typeof cfg.provider === 'string' && cfg.provider.trim()) {
    return cfg.provider
  }
  if (typeof cfg.vendor === 'string' && cfg.vendor.trim()) return cfg.vendor
  return 'LLM 通道'
}

export function readAssetModel(asset: AiAsset): string {
  const cfg = asset.config
  if (typeof cfg.model === 'string' && cfg.model.trim()) return cfg.model
  if (typeof cfg.model_name === 'string' && cfg.model_name.trim()) {
    return cfg.model_name
  }
  return '—'
}

export function readRunDuration(run: AiRun): string {
  const usage = run.usage
  if (usage && typeof usage.duration_ms === 'number') {
    return usage.duration_ms >= 1000
      ? `${(usage.duration_ms / 1000).toFixed(1)}s`
      : `${Math.round(usage.duration_ms)}ms`
  }
  const start = new Date(run.created_at).getTime()
  const end = new Date(run.updated_at).getTime()
  if (!Number.isNaN(start) && !Number.isNaN(end) && end > start) {
    const ms = end - start
    return ms >= 1000 ? `${(ms / 1000).toFixed(1)}s` : `${ms}ms`
  }
  return '—'
}
