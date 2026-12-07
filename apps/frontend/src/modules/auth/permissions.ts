import type { AuthUser } from './api'

export function hasPermission(
  user: AuthUser | null | undefined,
  permission: string,
): boolean {
  if (!user) return false
  return (
    user.is_admin ||
    user.permissions.some((item) => String(item) === permission)
  )
}
