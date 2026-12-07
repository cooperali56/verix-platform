import type { WorkspacePage } from '@/features/workbench'

import { modules } from './modules'
import type { ModuleDeclaration } from './module-registry'

export function buildWorkspacePages(
  declarations: readonly ModuleDeclaration[],
) {
  return declarations
    .flatMap(({ routes }) =>
      (routes ?? []).flatMap(({ id, permission, navigation }) =>
        navigation
          ? [
              {
                ...navigation,
                routeId: id,
                path: id === '/' ? id : id.replace(/\/$/, ''),
                permission,
              },
            ]
          : [],
      ),
    )
    .sort(
      (first, second) => first.order - second.order,
    ) as readonly WorkspacePage[]
}

export const workspacePages = buildWorkspacePages(modules)

const projectPath =
  /^\/projects\/[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}(?:\/[\w-]+)*$/i

const legacyWorkspacePaths = new Set([
  '/users',
  '/roles',
  '/tasks',
  '/system-monitoring',
  '/platform/operations/monitoring',
  '/platform/operations/tasks',
  '/audit',
  '/system-settings',
  '/profile',
  '/settings',
])

export function workspaceReturnPath(href: string) {
  const path = href.split(/[?#]/, 1)[0] ?? ''
  return legacyWorkspacePaths.has(path) ||
    workspacePages.some(
      (page) => page.scope === 'global' && page.path === path,
    ) ||
    projectPath.test(path)
    ? href
    : undefined
}
