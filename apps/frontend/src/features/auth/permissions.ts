import type { Permission } from '@/api/permissions'

import { useSession } from './session'

const empty: readonly Permission[] = []

export function can(permissions: readonly Permission[], required?: Permission) {
  return required === undefined || permissions.includes(required)
}

export function usePermissions(): readonly Permission[] {
  return useSession(({ session }) =>
    session.kind === 'authenticated' ? session.user.permissions : empty,
  )
}
