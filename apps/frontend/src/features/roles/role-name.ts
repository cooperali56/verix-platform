import { useTranslation } from 'react-i18next'

import type { Role } from './queries'

const builtin = ['super-admin', 'role-admin', 'system-viewer'] as const

export function useRoleName() {
  const { t } = useTranslation('roles')
  return (role: Role) => {
    const key = builtin.find((name) => name === role.name)
    return role.builtin && key ? t(key) : role.name
  }
}
