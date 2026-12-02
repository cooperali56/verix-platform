import { useNavigate, useRouterState } from '@tanstack/react-router'
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'

import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { can, usePermissions } from '@/features/auth'

const identityTabs = [
  { id: 'users', label: 'users', permission: 'user:read', to: '/users' },
  {
    id: 'roles',
    label: 'roleManagement',
    permission: 'role:read',
    to: '/roles',
  },
  {
    id: 'matrix',
    label: 'roles:matrix',
    permission: 'role:read',
    to: '/roles',
    hash: 'permission-matrix',
    hashScrollIntoView: false,
  },
] as const

const operationsTabs = [
  {
    id: 'tasks',
    label: 'taskManagement',
    permission: 'task:read',
    to: '/tasks',
    search: {},
  },
  {
    id: 'monitoring',
    label: 'systemMonitoring',
    permission: 'system:read',
    to: '/system-monitoring',
  },
  {
    id: 'maintenance',
    label: 'systemMaintenance',
    permission: 'task:read',
    to: '/tasks',
    search: { view: 'schedules' },
  },
] as const

export function PlatformPageTabs({ children }: { children: ReactNode }) {
  const { t } = useTranslation(['workbench', 'roles'])
  const permissions = usePermissions()
  const navigate = useNavigate()
  const routeId = useRouterState({
    select: ({ matches }) => matches.at(-1)?.routeId,
  })
  const hash = useRouterState({ select: ({ location }) => location.hash })
  const showsSchedules = useRouterState({
    select: ({ location }) => location.search.view === 'schedules',
  })

  const isIdentity = routeId === '/users' || routeId === '/roles'
  const isMonitoring =
    routeId === '/system-monitoring' ||
    (routeId === '/' && hash === 'system-health')
  if (!isIdentity && !isMonitoring && routeId !== '/tasks') return children

  const tabs = (isIdentity ? identityTabs : operationsTabs).filter(
    ({ permission }) => can(permissions, permission),
  )
  const active = (() => {
    if (routeId === '/users') return 'users'
    if (routeId === '/roles')
      return hash === 'permission-matrix' ? 'matrix' : 'roles'
    if (isMonitoring) return 'monitoring'
    return showsSchedules ? 'maintenance' : 'tasks'
  })()
  if (!tabs.some(({ id }) => id === active)) return children

  return (
    <Tabs
      value={active}
      activationMode="manual"
      onValueChange={(value) => {
        const tab = tabs.find(({ id }) => id === value)
        if (tab) void navigate(tab)
      }}
    >
      <div className="mx-auto w-full max-w-[72rem] px-(--page-gutter) pt-(--layout-gap)">
        <TabsList
          aria-label={t(isIdentity ? 'identityAndAccess' : 'systemOperations')}
        >
          {tabs.map(({ id, label }) => (
            <TabsTrigger key={id} value={id}>
              {t(label)}
            </TabsTrigger>
          ))}
        </TabsList>
      </div>
      <TabsContent value={active}>{children}</TabsContent>
      {tabs
        .filter(({ id }) => id !== active)
        .map(({ id }) => (
          <TabsContent key={id} value={id} />
        ))}
    </Tabs>
  )
}
