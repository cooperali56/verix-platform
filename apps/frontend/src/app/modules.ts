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
    dependencies: ['auth', 'roles'],
    routes: [
      {
        id: '/identity/users',
        permission: 'user:read',
        navigation: {
          scope: 'global',
          group: 'platform',
          order: 10,
          label: 'users',
          platformSection: 'identityAndAccess',
          icon: UsersRound,
        },
      },
      { id: '/profile' },
      {
        id: '/account/profile',
        navigation: {
          scope: 'global',
          group: 'account',
          order: 10,
          label: 'profile',
          icon: UserRound,
        },
      },
      { id: '/users' },
      { id: '/recover' },
    ],
  },
  {
    id: 'audit',
    dependencies: ['auth'],
    routes: [
      { id: '/audit' },
      {
        id: '/platform/audit',
        permission: 'audit:read',
        navigation: {
          scope: 'global',
          group: 'platform',
          order: 60,
          label: 'audit',
          platformSection: 'systemSettings',
          sidebarLabel: 'auditLog',
          icon: ClipboardList,
        },
      },
    ],
  },
  {
    id: 'configuration',
    dependencies: ['auth'],
    routes: [
      { id: '/system-settings' },
      {
        id: '/platform/settings',
        permission: 'config:read',
        navigation: {
          scope: 'global',
          group: 'platform',
          order: 70,
          label: 'systemSettings',
          platformSection: 'systemSettings',
          sidebarLabel: 'platformConfiguration',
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
          group: 'developer',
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
          group: 'developer',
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
        id: '/identity/roles',
        permission: 'role:read',
        navigation: {
          scope: 'global',
          group: 'platform',
          order: 20,
          label: 'roles',
          platformSection: 'identityAndAccess',
          sidebarLabel: 'roleManagement',
          icon: ShieldCheck,
        },
      },
      { id: '/roles' },
      {
        id: '/identity/permissions',
        permission: 'role:read',
        navigation: {
          scope: 'global',
          group: 'platform',
          order: 21,
          label: 'permissionMatrix',
          platformSection: 'identityAndAccess',
          icon: ShieldCheck,
        },
      },
    ],
  },
  {
    id: 'settings',
    routes: [
      { id: '/settings' },
      {
        id: '/account/preferences',
        navigation: {
          scope: 'global',
          group: 'account',
          order: 20,
          label: 'settings',
          icon: Settings,
        },
      },
    ],
  },
  {
    id: 'system',
    dependencies: ['auth'],
    routes: [
      { id: '/system-monitoring' },
      { id: '/platform/operations/monitoring' },
      {
        id: '/platform/monitoring',
        permission: 'system:read',
        navigation: {
          scope: 'global',
          group: 'platform',
          order: 40,
          label: 'systemMonitoring',
          platformSection: 'systemSettings',
          icon: Activity,
        },
      },
    ],
  },
  {
    id: 'tasks',
    dependencies: ['auth'],
    routes: [
      { id: '/tasks' },
      { id: '/platform/operations/tasks' },
      {
        id: '/platform/tasks',
        permission: 'task:read',
        navigation: {
          scope: 'global',
          group: 'platform',
          order: 45,
          label: 'tasks',
          platformSection: 'systemSettings',
          sidebarLabel: 'taskManagement',
          icon: ListChecks,
        },
      },
    ],
  },
  {
    id: 'workbench',
    dependencies: ['auth', 'system', 'projects'],
    routes: [
      {
        id: '/',
        navigation: {
          scope: 'global',
          group: 'business',
          order: 10,
          label: 'overview',
          sidebarLabel: 'workbench',
          icon: House,
        },
      },
    ],
  },
] as const satisfies readonly ModuleDeclaration<
  Exclude<keyof FileRoutesById, '__root__'>
>[]
