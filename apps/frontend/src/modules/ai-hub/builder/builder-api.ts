import type { components } from '@/api/generated/schema'
import { apiClient } from '@/shared/api'

export type AiAsset = components['schemas']['Asset']
export type AssetVersion = components['schemas']['AssetVersion']
export type AiRun = components['schemas']['Run']
export type ModelResource = components['schemas']['Resource']
export type Capability = components['schemas']['Capability']

export type BuilderWorkspace = {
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

export type BuilderMessage = {
  id: string
  role: 'user' | 'assistant' | string
  content: string
  builder_run_id: string | null
  metadata: {
    touched_assets?: string[]
    debug_runs?: string[]
    evidence?: Record<string, unknown>
    [key: string]: unknown
  }
  created_at: string
}

export type BuilderPlan = {
  plan_id: string
  business_number: string
  capability_id: string
  status: string
  fingerprint: string
  plan: {
    capability_name?: string
    execution_type?: string
    next_version?: number
    asset_id?: string
    dependencies?: {
      skills?: Array<{ asset_id: string; name: string; version: number }>
      tools?: Array<{ asset_id: string; name: string; version: number }>
      [key: string]: unknown
    }
    checks?: Array<{
      check: string
      ok: boolean
      detail?: string
      asset_id?: string
      [key: string]: unknown
    }>
    required_actions?: string[]
    requires?: string[]
    note?: string
    [key: string]: unknown
  }
  created_at: string
}

export type BuilderWorkspaceDetail = {
  workspace: BuilderWorkspace
  assets: Array<{ asset_id: string; role: string }>
  messages: BuilderMessage[]
  plans: BuilderPlan[]
}

export type BuilderRun = {
  run_id: string
  business_number: string
  workspace_id: string
  status: string
  summary: string | null
  output: {
    touched_assets?: string[]
    debug_run_ids?: string[]
    draft_writes?: number
    [key: string]: unknown
  } | null
  error_code: string | null
  error_message: string | null
  usage: {
    input_tokens?: number | null
    output_tokens?: number | null
    duration_ms?: number | null
    cost_known?: boolean
    tool_writes?: number
    debug_runs?: number
    [key: string]: unknown
  } | null
  debug_run_ids: string[]
  task_run_id: string | null
  trace_id: string | null
  created_at: string
  updated_at: string
}

export type BuilderRunAccepted = {
  run_id: string
  business_number: string
  workspace_id: string
  status: string
  task_run_id: string
}

function query(projectId: string): string {
  return `?project_id=${encodeURIComponent(projectId)}`
}

export function listBuilderWorkspaces(
  projectId: string,
  signal: AbortSignal,
): Promise<BuilderWorkspace[]> {
  return apiClient.request<BuilderWorkspace[]>(
    `/ai/builder/workspaces${query(projectId)}`,
    { signal },
  )
}

export function createBuilderWorkspace(
  projectId: string,
  name: string,
  description: string | null,
): Promise<BuilderWorkspace> {
  return apiClient.request<BuilderWorkspace>('/ai/builder/workspaces', {
    method: 'POST',
    body: { project_id: projectId, name, description },
  })
}

export function getBuilderWorkspace(
  projectId: string,
  workspaceId: string,
  signal: AbortSignal,
): Promise<BuilderWorkspaceDetail> {
  return apiClient.request<BuilderWorkspaceDetail>(
    `/ai/builder/workspaces/${workspaceId}${query(projectId)}`,
    { signal },
  )
}

export function updateBuilderWorkspace(
  projectId: string,
  workspaceId: string,
  data: { name?: string; description?: string; archived?: boolean },
): Promise<BuilderWorkspace> {
  return apiClient.request<BuilderWorkspace>(
    `/ai/builder/workspaces/${workspaceId}${query(projectId)}`,
    { method: 'PATCH', body: data },
  )
}

export function submitBuilderMessage(
  projectId: string,
  workspaceId: string,
  message: string,
): Promise<BuilderRunAccepted> {
  return apiClient.request<BuilderRunAccepted>(
    `/ai/builder/workspaces/${workspaceId}/messages${query(projectId)}`,
    { method: 'POST', body: { message } },
  )
}

export function getBuilderRun(
  projectId: string,
  runId: string,
  signal: AbortSignal,
): Promise<BuilderRun> {
  return apiClient.request<BuilderRun>(
    `/ai/builder/runs/${runId}${query(projectId)}`,
    { signal },
  )
}

export function cancelBuilderRun(
  projectId: string,
  runId: string,
): Promise<BuilderRun> {
  return apiClient.request<BuilderRun>(
    `/ai/builder/runs/${runId}/cancel${query(projectId)}`,
    { method: 'POST' },
  )
}

export function listAssets(
  projectId: string,
  signal: AbortSignal,
): Promise<AiAsset[]> {
  return apiClient.request<AiAsset[]>(`/ai/assets${query(projectId)}`, {
    signal,
  })
}

export function getAsset(
  projectId: string,
  assetId: string,
  signal: AbortSignal,
): Promise<AiAsset> {
  return apiClient.request<AiAsset>(
    `/ai/assets/${assetId}${query(projectId)}`,
    { signal },
  )
}

export function saveAssetDraft(
  projectId: string,
  assetId: string,
  config: Record<string, unknown>,
  notes?: string,
): Promise<AssetVersion> {
  return apiClient.request<AssetVersion>(
    `/ai/assets/${assetId}/draft${query(projectId)}`,
    { method: 'PUT', body: { config, notes: notes || null } },
  )
}

export function listAssetVersions(
  projectId: string,
  assetId: string,
  signal: AbortSignal,
): Promise<AssetVersion[]> {
  return apiClient.request<AssetVersion[]>(
    `/ai/assets/${assetId}/versions${query(projectId)}`,
    { signal },
  )
}

export function publishAsset(
  projectId: string,
  assetId: string,
  notes?: string,
): Promise<AssetVersion> {
  return apiClient.request<AssetVersion>(
    `/ai/assets/${assetId}/publish${query(projectId)}`,
    { method: 'POST', body: { notes: notes || null } },
  )
}

export function listModelResources(
  projectId: string,
  signal: AbortSignal,
): Promise<ModelResource[]> {
  return apiClient.request<ModelResource[]>(
    `/ai/resources${query(projectId)}&type=model_provider`,
    { signal },
  )
}

export function getCapability(
  projectId: string,
  capabilityId: string,
  signal: AbortSignal,
): Promise<Capability> {
  return apiClient.request<Capability>(
    `/ai/capabilities/${capabilityId}${query(projectId)}`,
    { signal },
  )
}

export function publishCapability(
  projectId: string,
  capabilityId: string,
  modelResourceId: string | null,
): Promise<unknown> {
  return apiClient.request(
    `/ai/capabilities/${capabilityId}/publish${query(projectId)}`,
    { method: 'POST', body: { model_resource_id: modelResourceId } },
  )
}

export function submitRun(
  projectId: string,
  capabilityId: string,
  input: Record<string, unknown>,
  provider = 'agno',
): Promise<AiRun> {
  return apiClient.request<AiRun>('/ai/runs', {
    method: 'POST',
    body: {
      project_id: projectId,
      capability_id: capabilityId,
      provider,
      input,
    },
  })
}

export function getRun(
  projectId: string,
  runId: string,
  signal: AbortSignal,
): Promise<AiRun> {
  return apiClient.request<AiRun>(`/ai/runs/${runId}${query(projectId)}`, {
    signal,
  })
}

export function cancelRun(projectId: string, runId: string): Promise<AiRun> {
  return apiClient.request<AiRun>(
    `/ai/runs/${runId}/cancel${query(projectId)}`,
    { method: 'POST' },
  )
}

export type QualityPolicy = {
  policy_id?: string
  business_number?: string
  version?: number
  enabled?: boolean
  min_pass_rate?: number
  required_evaluators?: string[]
  max_regression?: number
  require_human?: boolean
  [key: string]: unknown
}

export function getQualityPolicy(
  projectId: string,
  capabilityId: string,
  signal: AbortSignal,
): Promise<QualityPolicy> {
  return apiClient.request<QualityPolicy>(
    `/ai/eval/quality-policies${query(projectId)}&capability_id=${encodeURIComponent(capabilityId)}`,
    { signal },
  )
}
