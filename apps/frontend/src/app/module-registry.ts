import type { Permission } from '@/api/permissions'
import type { WorkspacePage } from '@/features/workbench'

export type RouteNavigation = Pick<
  WorkspacePage,
  | 'scope'
  | 'group'
  | 'order'
  | 'label'
  | 'icon'
  | 'platformSection'
  | 'sidebarLabel'
  | 'sidebarLinks'
>

export type ModuleDeclaration<RouteId extends string = string> = {
  id: string
  dependencies?: readonly string[]
  routes?: readonly {
    id: RouteId
    permission?: Permission
    navigation?: RouteNavigation
  }[]
}

export type RegisteredRoute = {
  id: string
  fullPath: string
  path?: string
  caseSensitive?: boolean
}

export function registerModules(
  modules: readonly ModuleDeclaration[],
  routes: readonly RegisteredRoute[],
) {
  const byId = new Map<string, ModuleDeclaration>()
  const registeredRoutes = new Map<
    string,
    NonNullable<ModuleDeclaration['routes']>[number]
  >()
  for (const module of modules) {
    if (byId.has(module.id)) throw new Error(`Duplicate module: ${module.id}`)
    byId.set(module.id, module)
    for (const route of module.routes ?? []) {
      if (registeredRoutes.has(route.id)) {
        throw new Error(`Duplicate route registration: ${route.id}`)
      }
      registeredRoutes.set(route.id, route)
    }
  }

  const visited = new Set<string>()
  const visiting = new Set<string>()
  function visit(id: string) {
    if (visited.has(id)) return
    if (visiting.has(id)) throw new Error(`Module dependency cycle: ${id}`)
    const module = byId.get(id)
    if (!module) throw new Error(`Unknown module dependency: ${id}`)
    visiting.add(id)
    module.dependencies?.forEach(visit)
    visiting.delete(id)
    visited.add(id)
  }
  byId.forEach(({ id }) => visit(id))

  const navigationOrders = new Set<string>()
  for (const { id, navigation } of registeredRoutes.values()) {
    if (!navigation) continue
    for (const { group, order } of [
      navigation,
      ...(navigation.sidebarLinks ?? []),
    ]) {
      const key = `${group}:${order}`
      if (
        !Number.isSafeInteger(order) ||
        order < 0 ||
        navigationOrders.has(key)
      ) {
        throw new Error(`Invalid or duplicate navigation order: ${id}`)
      }
      navigationOrders.add(key)
    }
  }

  const shapes = new Map<string, string>()
  const actualIds = new Set<string>()
  for (const { id, fullPath, path, caseSensitive } of routes) {
    if (actualIds.has(id)) throw new Error(`Duplicate route ID: ${id}`)
    actualIds.add(id)
    const route = registeredRoutes.get(id)
    if (!route) throw new Error(`Unregistered route: ${id}`)
    const scope = route.navigation?.scope
    const projectPath = /^\/projects\/\$projectId(?:\/|$)/.test(fullPath)
    if (
      (scope === 'global' && fullPath.includes('$')) ||
      (scope === 'project' && !projectPath)
    ) {
      throw new Error(`Invalid navigation scope: ${id}`)
    }
    // Pathless layouts share their children's URLs. Index routes intentionally
    // share their parent's URL and match before the parent at that exact URL.
    if (!path) continue
    const template = caseSensitive ? fullPath : fullPath.toLowerCase()
    const shape =
      (template
        .replace(
          /\{(-?)\$[\w]+\}|\$[\w]+/g,
          (_, optional: string | undefined) =>
            optional === '-' ? '{-$}' : '$param',
        )
        .replace(/\/$/, '') || '/') + (path === '/' ? ' [index]' : '')
    const previous = shapes.get(shape)
    if (previous) throw new Error(`Route conflict: ${previous} and ${id}`)
    shapes.set(shape, id)
  }
  for (const id of registeredRoutes.keys()) {
    if (!actualIds.has(id)) throw new Error(`Unknown route: ${id}`)
  }
  return registeredRoutes
}
