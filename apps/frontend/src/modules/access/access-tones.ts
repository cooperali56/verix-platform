export type MineralTone =
  'vermilion' | 'cobalt' | 'viridian' | 'marigold' | 'berry'

const TONES: readonly MineralTone[] = [
  'vermilion',
  'cobalt',
  'viridian',
  'marigold',
  'berry',
]

export function toneForKey(key: string): MineralTone {
  let hash = 0
  for (let index = 0; index < key.length; index += 1) {
    hash = (hash * 31 + key.charCodeAt(index)) >>> 0
  }
  return TONES[hash % TONES.length] ?? 'cobalt'
}

export function toneForPermissionModule(moduleName: string): MineralTone {
  const lower = moduleName.toLowerCase()
  if (
    lower.includes('identity') ||
    lower.includes('user') ||
    lower.includes('role') ||
    lower.includes('身份') ||
    lower.includes('权限')
  ) {
    return 'vermilion'
  }
  if (lower.includes('ai') || lower.includes('智能')) {
    return 'berry'
  }
  if (
    lower.includes('audit') ||
    lower.includes('task') ||
    lower.includes('审计') ||
    lower.includes('任务')
  ) {
    return 'marigold'
  }
  if (lower.includes('project') || lower.includes('项目')) {
    return 'viridian'
  }
  return 'cobalt'
}

export function permissionModuleLabel(moduleName: string): string {
  const map: Record<string, string> = {
    identity: '身份与权限',
    user: '身份与权限',
    users: '身份与权限',
    role: '身份与权限',
    roles: '身份与权限',
    permission: '身份与权限',
    permissions: '身份与权限',
    system: '平台治理',
    config: '平台治理',
    platform: '平台治理',
    audit: '审计与日志',
    task: '后台任务',
    tasks: '后台任务',
    project: '项目管理',
    projects: '项目管理',
    ai: 'AI 测试引擎',
    'ai-hub': 'AI 测试引擎',
    frontend: '平台治理',
  }
  return map[moduleName.toLowerCase()] ?? moduleName
}

export function formatShortDate(value: string): string {
  const parsed = new Date(value)
  if (Number.isNaN(parsed.getTime())) return value.slice(0, 10)
  return parsed.toISOString().slice(0, 10)
}
