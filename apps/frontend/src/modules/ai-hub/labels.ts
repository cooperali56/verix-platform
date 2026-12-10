import type { StatusTone } from '@/design-system'

import type { AiAsset, AiBuilderWorkspace, AiRun } from './api'

export const WORKSPACE_STATUS: Record<
  string,
  { label: string; tone: StatusTone }
> = {
  active: { label: '进行中', tone: 'success' },
  archived: { label: '已归档', tone: 'neutral' },
}

export const RUN_STATUS: Record<string, { label: string; tone: StatusTone }> = {
  queued: { label: '排队中', tone: 'neutral' },
  running: { label: '运行中', tone: 'running' },
  cancel_requested: { label: '取消中', tone: 'warning' },
  succeeded: { label: '已完成', tone: 'success' },
  failed: { label: '失败', tone: 'failure' },
  cancelled: { label: '已取消', tone: 'neutral' },
  timed_out: { label: '已超时', tone: 'failure' },
}

export const ASSET_STATUS: Record<string, { label: string; tone: StatusTone }> =
  {
    draft: { label: '草稿', tone: 'warning' },
    published: { label: '已发布', tone: 'success' },
    disabled: { label: '已停用', tone: 'neutral' },
  }

export const ASSET_TYPE_LABELS: Record<string, string> = {
  agent: 'Agent',
  skill: 'Skill',
  tool: 'Tool',
  workflow: 'Workflow',
  prompt: 'Prompt',
  knowledge_base: '知识库',
}

export const EXECUTION_TYPE_LABELS: Record<string, string> = {
  direct_llm: 'Direct LLM',
  agent: 'Agent',
  tool: 'Tool',
  workflow: 'Workflow',
}

export function workspaceStatus(status: string) {
  return WORKSPACE_STATUS[status] ?? { label: status, tone: 'neutral' as const }
}

export function runStatus(status: string) {
  return RUN_STATUS[status] ?? { label: status, tone: 'neutral' as const }
}

export function assetStatus(asset: AiAsset) {
  if (!asset.enabled) return { label: '已停用', tone: 'neutral' as const }
  return (
    ASSET_STATUS[asset.status] ?? {
      label: asset.status,
      tone: 'neutral' as const,
    }
  )
}

export function workspaceMeta(workspace: AiBuilderWorkspace): string {
  return [workspace.business_number, formatUpdated(workspace.updated_at)]
    .filter(Boolean)
    .join(' · ')
}

export function runMeta(run: AiRun): string {
  const parts = [run.business_number]
  const duration = run.usage?.duration_ms
  if (typeof duration === 'number' && Number.isFinite(duration)) {
    parts.push(formatDuration(duration))
  }
  parts.push(formatUpdated(run.created_at))
  return parts.join(' · ')
}

export function assetMeta(asset: AiAsset): string {
  return formatUpdated(asset.updated_at)
}

const shortDateTime = new Intl.DateTimeFormat('zh-CN', {
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
})

function formatUpdated(value: string): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return `更新于 ${shortDateTime.format(date)}`
}

function formatDuration(value: number): string {
  if (value < 1_000) return `${Math.round(value)} ms`
  const seconds = value / 1_000
  return `${seconds >= 10 ? Math.round(seconds) : seconds.toFixed(1)} s`
}
