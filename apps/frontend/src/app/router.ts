import { createRouter } from '@tanstack/react-router'

import { routeTree } from '@/routeTree.gen'

import { registerModules } from './module-registry'
import { modules } from './modules'
import { workspacePages, workspaceReturnPath } from './workspace-navigation'

export const router = createRouter({
  routeTree,
  defaultPreload: 'intent',
  context: { workspacePages, workspaceReturnPath },
})

registerModules(
  modules,
  Object.values(router.routesById)
    .filter((route) => route.id !== '__root__')
    .map(({ id, fullPath, path, options }) => ({
      id,
      fullPath,
      path,
      caseSensitive: options.caseSensitive,
    })),
)

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router
  }
}
