import type { StatusTone } from '@/design-system'

import type { AuditCategory, AuditEvent } from './api'

export const AUDIT_CATEGORY_LABELS: Record<AuditCategory, string> = {
  operation: '操作',
  login: '登录',
  security: '安全',
}

export const AUDIT_OUTCOME_LABELS: Record<AuditEvent['outcome'], string> = {
  success: '成功',
  failure: '失败',
  denied: '拒绝',
}

export const AUDIT_OUTCOME_TONES: Record<AuditEvent['outcome'], StatusTone> = {
  success: 'success',
  failure: 'failure',
  denied: 'warning',
}

const ACTION_LABELS: Record<string, string> = {
  'auth.login': '账号登录',
  'auth.logout': '退出登录',
  'auth.refresh': '会话刷新',
  'auth.refresh_replay': '刷新令牌重放',
  'user.bootstrap': '初始化管理员',
  'access.denied': '访问被拒绝',
  'role.create': '创建角色',
  'role.update': '更新角色',
  'role.delete': '删除角色',
  'user.roles': '变更用户角色',
  'user.status': '变更用户状态',
  'user.create': '创建用户',
  'user.update': '更新用户',
  'user.delete': '删除用户',
  'user.reset': '重置用户密码',
  'user.recover': '设置账号密码',
  'profile.update': '更新个人资料',
  'profile.password': '修改密码',
  'system.config': '更新系统配置',
  'task.submit': '提交后台任务',
  'task.cancel': '取消后台任务',
  'task.retry': '重试后台任务',
  'audit.export': '导出审计日志',
}

const MODULE_LABELS: Record<string, string> = {
  auth: '身份认证',
  accounts: '账号管理',
  rbac: '角色权限',
  system: '系统配置',
  tasks: '后台任务',
  audit: '审计',
  security: '安全',
}

export function auditActionLabel(action: string): string {
  return ACTION_LABELS[action] ?? action
}

export function auditModuleLabel(module: string): string {
  return MODULE_LABELS[module] ?? module
}
