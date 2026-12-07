import {
  QueryClient,
  QueryClientProvider,
  useQuery,
} from '@tanstack/react-query'
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  Outlet,
  RouterProvider,
} from '@tanstack/react-router'
import { act, fireEvent, render, screen } from '@testing-library/react'
import { Folder } from 'lucide-react'
import { useState } from 'react'
import { afterEach, expect, it, vi } from 'vitest'

import { apiClient } from '@/api/client'
import { registerModules } from '@/app/module-registry'
import type { ModuleDeclaration, RegisteredRoute } from '@/app/module-registry'
import { modules } from '@/app/modules'
import { router } from '@/app/router'
import {
  buildWorkspacePages,
  workspacePages,
  workspaceReturnPath,
} from '@/app/workspace-navigation'
import { Button } from '@/components/ui/button'
import { can, usePermissions, useSession } from '@/features/auth'
import { ProjectScope, useProjectContext } from '@/features/projects'
import '@/i18n'

function actualRoutes() {
  return Object.values(router.routesById)
    .filter(({ id }) => id !== '__root__')
    .map(({ id, fullPath, path }) => ({ id, fullPath, path }))
}

it('registers all production routes and matches existing navigation permissions', () => {
  const registered = registerModules(modules, actualRoutes())
  const navigation = [...registered.values()].filter(
    (route) => route.navigation,
  )
  expect(
    navigation.map(({ id, permission }) => [id, permission]).sort(),
  ).toEqual(
    workspacePages
      .map(({ routeId, permission }) => [routeId, permission])
      .sort(),
  )
})

it('preserves platform search and fragment links during sign-in', () => {
  expect(workspaceReturnPath('/tasks?view=schedules')).toBe(
    '/tasks?view=schedules',
  )
  expect(workspaceReturnPath('/roles#permission-matrix')).toBe(
    '/roles#permission-matrix',
  )
  expect(workspaceReturnPath('/#system-health')).toBe('/#system-health')
  expect(workspaceReturnPath('//remote.test/tasks')).toBeUndefined()
  expect(workspaceReturnPath('https://remote.test/tasks')).toBeUndefined()
})

it('assembles a future business menu entry using only the module declaration', () => {
  const route = { id: '/example', path: 'example', fullPath: '/example' }
  const futureModule = {
    id: 'example',
    routes: [
      {
        id: route.id,
        permission: 'system:read',
        navigation: {
          scope: 'global',
          group: 'business',
          order: 15,
          label: 'components',
          icon: Folder,
        },
      },
    ],
  } satisfies ModuleDeclaration
  const declarations = [...modules, futureModule]
  registerModules(declarations, [...actualRoutes(), route])
  expect(
    buildWorkspacePages(declarations)
      .filter(
        (page) => page.group === 'business' && page.sidebarLabel !== false,
      )
      .map(({ routeId, permission }) => ({ routeId, permission })),
  ).toEqual([
    { routeId: '/', permission: undefined },
    { routeId: '/example', permission: 'system:read' },
    { routeId: '/projects/', permission: 'project:read' },
  ])
  expect(workspacePages.some(({ routeId }) => routeId === '/example')).toBe(
    false,
  )
})

const declarations = [{ id: 'one', routes: [{ id: '/one' }] }] as const
const routes = [{ id: '/one', path: 'one', fullPath: '/one' }]

it.each([
  [[...declarations, ...declarations], routes, 'Duplicate module'],
  [
    [...declarations, { id: 'two', routes: [{ id: '/one' }] }],
    routes,
    'Duplicate route registration',
  ],
  [
    [...declarations, { id: 'two', dependencies: ['missing'] }],
    routes,
    'Unknown module dependency',
  ],
  [
    [
      { id: 'one', dependencies: ['two'] },
      { id: 'two', dependencies: ['one'] },
    ],
    [],
    'Module dependency cycle',
  ],
  [declarations, [], 'Unknown route'],
  [[], routes, 'Unregistered route'],
] satisfies [
  readonly ModuleDeclaration[],
  readonly RegisteredRoute[],
  string,
][])('rejects invalid registrations (%s)', (declared, actual, error) =>
  expect(() => registerModules(declared, actual)).toThrow(error),
)

function checkPaths(routes: RegisteredRoute[]) {
  return registerModules([{ id: 'routes', routes }], routes)
}

it.each([
  ['/items/$key', '/items/$name'],
  ['/items/{-$key}', '/items/{-$name}'],
  ['/items/$', '/ITEMS/$'],
])('rejects equal-priority templates %s and %s', (first, second) => {
  expect(() =>
    checkPaths([
      { id: 'first', path: first, fullPath: first },
      { id: 'second', path: second, fullPath: second },
    ]),
  ).toThrow('Route conflict')
})

it('allows static precedence, nested index and pathless layouts', () => {
  expect(
    checkPaths([
      { id: 'items', path: 'items', fullPath: '/items' },
      { id: 'index', path: '/', fullPath: '/items/' },
      { id: 'layout', fullPath: '/items' },
      { id: 'new', path: 'new', fullPath: '/items/new' },
      { id: 'item', path: '$item', fullPath: '/items/$item' },
      { id: 'rest', path: '$', fullPath: '/items/$' },
    ]).size,
  ).toBe(6)
})

function ExampleModule() {
  const project = useProjectContext()
  const allowed = can(usePermissions(), 'system:read')
  const [requested, setRequested] = useState(false)
  const result = useQuery({
    queryKey: ['example', project.id],
    queryFn: async ({ signal }) =>
      (
        await apiClient.get<{ name: string }>(
          `/projects/${project.id}/example`,
          { signal },
        )
      ).data,
    enabled: allowed && requested,
  })
  return (
    <Button disabled={!allowed} onClick={() => setRequested(true)}>
      {result.data?.name ?? 'Load'}
    </Button>
  )
}

afterEach(() => {
  useSession.setState({ session: { kind: 'unknown' } })
  vi.restoreAllMocks()
})

it('composes a temporary module with authorized project context and a project query', async () => {
  const projectId = '019a0000-0000-7000-8000-000000000001'
  const get = vi.spyOn(apiClient, 'get').mockImplementation(async (path) => ({
    data:
      path === `/projects/${projectId}/example`
        ? { name: 'Loaded' }
        : path === '/projects'
          ? []
          : { id: projectId },
  }))
  const user = {
    id: 'test-user',
    username: 'viewer',
    is_admin: false,
  }
  useSession.setState({
    session: {
      kind: 'authenticated',
      user: { ...user, permissions: ['project:read'] },
    },
  })
  const root = createRootRoute({ component: Outlet })
  const project = createRoute({
    getParentRoute: () => root,
    path: '/projects/$projectId',
    component: () => <ProjectScope projectId={project.useParams().projectId} />,
  })
  const example = createRoute({
    getParentRoute: () => project,
    path: 'example',
    component: ExampleModule,
  })
  const isolated = createRouter({
    routeTree: root.addChildren([project.addChildren([example])]),
    history: createMemoryHistory({
      initialEntries: [`/projects/${projectId}/example`],
    }),
  })
  const navigation = {
    scope: 'project',
    group: 'business',
    order: 30,
    label: 'components',
    icon: Folder,
  } as const
  expect(
    registerModules(
      [
        { id: 'projects', routes: [{ id: project.id }] },
        {
          id: 'example',
          dependencies: ['projects'],
          routes: [{ id: example.id, permission: 'system:read', navigation }],
        },
      ],
      [project, example],
    ).get(example.id),
  ).toMatchObject({ navigation, permission: 'system:read' })
  const queryClient = new QueryClient()
  const view = render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={isolated} />
    </QueryClientProvider>,
  )
  try {
    const load = (await screen.findByRole('button', {
      name: 'Load',
    })) as HTMLButtonElement
    expect(load.disabled).toBe(true)
    expect(get.mock.calls.map(([path]) => path)).not.toContain(
      `/projects/${projectId}/example`,
    )
    act(() =>
      useSession.setState({
        session: {
          kind: 'authenticated',
          user: { ...user, permissions: ['project:read', 'system:read'] },
        },
      }),
    )
    fireEvent.click(load)
    expect(await screen.findByRole('button', { name: 'Loaded' })).toBeTruthy()
    expect(get).toHaveBeenCalledWith(`/projects/${projectId}/example`, {
      signal: expect.any(AbortSignal),
    })
    expect(queryClient.getQueryData(['example', projectId])).toEqual({
      name: 'Loaded',
    })
    expect(router.routesById).not.toHaveProperty('/projects/$projectId/example')
  } finally {
    view.unmount()
    queryClient.clear()
  }
})
