import {
  Activity,
  Box,
  ClipboardList,
  Folder,
  GalleryVerticalEnd,
  House,
  LayoutDashboard,
  ListChecks,
  Settings,
  ShieldCheck,
  SlidersHorizontal,
  UserRound,
  UsersRound,
} from 'lucide-react'

import type { FileRoutesById } from '@/routeTree.gen'

import type { ModuleDeclaration } from './module-registry'

export const modules = [
  { id: 'auth', routes: [{ id: '/login' }] },
  {
    id: 'accounts',
    dependencies: ['auth', 'roles', 'settings'],
    routes: [
      {
        id: '/users',
        permission: 'user:read',
        navigation: {
          scope: 'global',
          group: 'platform',
          order: 10,
          label: 'users',
          sidebarGroup: 'identityAndAccess',
          icon: UsersRound,
        },
      },
      {
        id: '/profile',
        navigation: {
          scope: 'global',
          group: 'account',
          order: 10,
          label: 'profile',
          icon: UserRound,
        },
      },
      { id: '/recover' },
    ],
  },
  {
    id: 'audit',
    dependencies: ['auth'],
    routes: [
      {
        id: '/audit',
        permission: 'audit:read',
        navigation: {
          scope: 'global',
          group: 'platform',
          order: 60,
          label: 'audit',
          sidebarLabel: 'auditLog',
          icon: ClipboardList,
        },
      },
    ],
  },
  {
    id: 'configuration',
    dependencies: ['auth', 'system'],
    routes: [
      {
        id: '/system-settings',
        permission: 'config:read',
        navigation: {
          scope: 'global',
          group: 'platform',
          order: 70,
          label: 'systemSettings',
          icon: SlidersHorizontal,
        },
      },
    ],
  },
  {
    id: 'frontend-assets',
    dependencies: ['auth'],
    routes: [
      {
        id: '/frontend-assets',
        permission: 'frontend_asset:read',
        navigation: {
          scope: 'global',
          group: 'platform',
          order: 90,
          label: 'frontendAssets',
          icon: GalleryVerticalEnd,
        },
      },
    ],
  },
  {
    id: 'gallery',
    routes: [
      {
        id: '/components',
        navigation: {
          scope: 'global',
          group: 'platform',
          order: 110,
          label: 'components',
          sidebarLabel: false,
          icon: Box,
        },
      },
    ],
  },
  {
    id: 'projects',
    dependencies: ['auth'],
    routes: [
      {
        id: '/projects/',
        permission: 'project:read',
        navigation: {
          scope: 'global',
          group: 'business',
          order: 30,
          label: 'projects',
          sidebarLabel: false,
          icon: Folder,
        },
      },
      { id: '/projects/$projectId', permission: 'project:read' },
      {
        id: '/projects/$projectId/',
        permission: 'project:read',
        navigation: {
          scope: 'project',
          group: 'business',
          order: 40,
          label: 'projectOverview',
          sidebarLabel: false,
          icon: LayoutDashboard,
        },
      },
    ],
  },
  {
    id: 'roles',
    dependencies: ['auth'],
    routes: [
      {
        id: '/roles',
        permission: 'role:read',
        navigation: {
          scope: 'global',
          group: 'platform',
          order: 20,
          label: 'roles',
          sidebarGroup: 'identityAndAccess',
          icon: ShieldCheck,
        },
      },
    ],
  },
  {
    id: 'settings',
    routes: [
      {
        id: '/settings',
        navigation: {
          scope: 'global',
          group: 'platform',
          order: 120,
          label: 'settings',
          sidebarLabel: false,
          icon: Settings,
        },
      },
    ],
  },
  {
    id: 'system',
    dependencies: ['auth'],
    routes: [
      {
        id: '/system-monitoring',
        permission: 'system:read',
        navigation: {
          scope: 'global',
          group: 'platform',
          order: 45,
          label: 'systemMonitoring',
          sidebarGroup: 'systemOperations',
          icon: Activity,
        },
      },
    ],
  },
  {
    id: 'tasks',
    dependencies: ['auth'],
    routes: [
      {
        id: '/tasks',
        permission: 'task:read',
        navigation: {
          scope: 'global',
          group: 'platform',
          order: 40,
          label: 'tasks',
          sidebarGroup: 'systemOperations',
          icon: ListChecks,
        },
      },
    ],
  },
  {
    id: 'workbench',
    dependencies: ['auth', 'system'],
    routes: [
      {
        id: '/',
        navigation: {
          scope: 'global',
          group: 'business',
          order: 10,
          label: 'overview',
          sidebarLabel: 'workbench',
          sidebarLinks: [
            {
              group: 'platform',
              order: 50,
              label: 'systemMonitoring',
              icon: Activity,
              hash: 'system-health',
              sidebarGroup: 'systemOperations',
              permission: 'system:read',
            },
          ],
          icon: House,
        },
      },
    ],
  },
] as const satisfies readonly ModuleDeclaration<
  Exclude<keyof FileRoutesById, '__root__'>
>[]
