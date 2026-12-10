import {
  Boxes,
  Braces,
  Database,
  Layers,
  MessageSquare,
  Workflow,
  Wrench,
  type LucideIcon,
} from 'lucide-react'

import type { StatusTone } from '@/design-system'

import { ASSET_TYPE_LABELS } from '../labels'

export const ASSET_ICONS: Record<string, LucideIcon> = {
  agent: Boxes,
  skill: Layers,
  tool: Wrench,
  workflow: Workflow,
  prompt: MessageSquare,
  knowledge_base: Database,
}

export function assetIcon(type: string): LucideIcon {
  return ASSET_ICONS[type] ?? Braces
}

export function assetTypeLabel(type: string): string {
  return ASSET_TYPE_LABELS[type] ?? type
}

export const WORKSPACE_STATUS_LABELS: Record<string, string> = {
  active: '进行中',
  archived: '已归档',
}

export const PLAN_STATUS_LABELS: Record<string, string> = {
  ready: '可准备',
  stale: '已失效',
  consumed: '已使用',
}

export const PLAN_STATUS_TONES: Record<string, StatusTone> = {
  ready: 'success',
  stale: 'warning',
  consumed: 'neutral',
}

export function planStatusLabel(status: string): string {
  return PLAN_STATUS_LABELS[status] ?? status
}

export function planStatusTone(status: string): StatusTone {
  return PLAN_STATUS_TONES[status] ?? 'neutral'
}

export function shortId(value: string | null | undefined): string {
  if (!value) return '—'
  return value.length > 12 ? `${value.slice(0, 8)}…` : value
}

export function parseJsonObject(
  value: string,
  label: string,
): Record<string, unknown> {
  const trimmed = value.trim()
  if (!trimmed) return {}
  let parsed: unknown
  try {
    parsed = JSON.parse(trimmed)
  } catch {
    throw new Error(`${label}不是有效 JSON。`)
  }
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    throw new Error(`${label}必须是 JSON 对象。`)
  }
  return parsed as Record<string, unknown>
}

export function parseJsonValue(value: string, label: string): unknown {
  const trimmed = value.trim()
  if (!trimmed) return undefined
  try {
    return JSON.parse(trimmed)
  } catch {
    throw new Error(`${label}不是有效 JSON。`)
  }
}

export function stringifyJson(value: unknown): string {
  if (value === undefined) return ''
  try {
    return JSON.stringify(value, null, 2)
  } catch {
    return ''
  }
}

export function configChangedKeys(
  base: Record<string, unknown>,
  draft: Record<string, unknown>,
): string[] {
  const keys = new Set([...Object.keys(base), ...Object.keys(draft)])
  return [...keys]
    .filter(
      (key) =>
        JSON.stringify(base[key] ?? null) !==
        JSON.stringify(draft[key] ?? null),
    )
    .sort()
}
