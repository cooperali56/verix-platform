// @vitest-environment node

import { join, relative, resolve } from 'node:path'
import ts from 'typescript'
import { describe, expect, it } from 'vitest'

import { modules } from '@/app/modules'

const root = resolve(import.meta.dirname, '../src')
const config = ts.findConfigFile(root, ts.sys.fileExists)!
const { options, fileNames } = ts.getParsedCommandLineOfConfigFile(
  config,
  {},
  {
    ...ts.sys,
    onUnRecoverableConfigFileDiagnostic: (diagnostic) => {
      throw new Error(
        ts.flattenDiagnosticMessageText(diagnostic.messageText, '\n'),
      )
    },
  },
)!

function owner(path: string) {
  return /^features\/([^/]+)\//.exec(path)?.[1]
}

function violations(
  sources: ReadonlyMap<string, string>,
  declarations: readonly {
    id: string
    dependencies?: readonly string[]
  }[] = modules,
) {
  const declared = new Map(
    declarations.map(({ id, dependencies }) => [id, dependencies ?? []]),
  )
  const moduleHost = {
    ...ts.sys,
    directoryExists: (path: string) =>
      ts.sys.directoryExists(path) ||
      [...sources.keys()].some((file) =>
        join(root, file).startsWith(path + '/'),
      ),
    fileExists: (path: string) =>
      sources.has(relative(root, path)) || ts.sys.fileExists(path),
  }
  const graph = new Map<string, Set<string>>()
  const errors: string[] = []
  for (const [path, code] of sources) {
    if (path === 'routeTree.gen.ts' || path.startsWith('api/generated/'))
      continue
    const source = owner(path)
    if (source && !declared.has(source))
      errors.push(`Unregistered module: ${source}`)
    const edges = new Set<string>()
    graph.set(path, edges)
    for (const reference of ts.preProcessFile(code, true, true).importedFiles) {
      const resolved = ts.resolveModuleName(
        reference.fileName,
        join(root, path),
        options,
        moduleHost,
      ).resolvedModule?.resolvedFileName
      if (!resolved) continue // TypeScript checks unresolved static imports.
      const targetPath = relative(root, resolved)
      if (targetPath.startsWith('..')) continue
      const target = owner(targetPath)
      if (targetPath !== 'routeTree.gen.ts') edges.add(targetPath)
      if (
        source &&
        /^(app\/|routes\/|main\.tsx$|routeTree\.gen\.ts$)/.test(targetPath)
      ) {
        errors.push(`Module imports App: ${path} -> ${targetPath}`)
      }
      if (!target || target === source) continue
      if (!source && !/^(app\/|routes\/)/.test(path)) {
        errors.push(`Shared imports module: ${path} -> ${targetPath}`)
      }
      if (source && !declared.get(source)?.includes(target)) {
        errors.push(`Undeclared dependency: ${source} -> ${target}`)
      }
      if (!/^features\/[^/]+\/index\.tsx?$/.test(targetPath)) {
        errors.push(`Private module import: ${path} -> ${targetPath}`)
      }
    }
  }
  const checked = new Set<string>()
  const stack = new Set<string>()
  function visit(path: string) {
    if (stack.has(path)) {
      errors.push(`Import cycle: ${[...stack, path].join(' -> ')}`)
      return
    }
    if (checked.has(path)) return
    stack.add(path)
    graph.get(path)?.forEach(visit)
    stack.delete(path)
    checked.add(path)
  }
  graph.forEach((_, path) => visit(path))
  return [...new Set(errors)]
}

describe('frontend source boundaries', () => {
  it('accepts the application graph and registers all feature entry points', () => {
    const sources = new Map(
      fileNames
        .filter((path) => path.startsWith(root + '/'))
        .map((path) => [relative(root, path), ts.sys.readFile(path)!] as const),
    )
    for (const { id } of modules) {
      expect(
        sources.has(`features/${id}/index.ts`) ||
          sources.has(`features/${id}/index.tsx`),
      ).toBe(true)
    }
    expect(violations(sources)).toEqual([])
  })

  const declarations = [{ id: 'one', dependencies: ['two'] }, { id: 'two' }]
  const fixtures = {
    'features/one/index.ts': 'export type View = string',
    'features/two/index.ts': 'export type View = string',
    'features/two/private.ts': 'export type View = string',
    'app/fixture.ts': 'export type View = string',
  }
  it.each([
    [
      'lib/fixture.ts',
      "import type { View } from '@/features/two'",
      'Shared imports module',
    ],
    [
      'features/one/check.ts',
      "export type { View } from '../../app/fixture'",
      'Module imports App',
    ],
    [
      'features/one/check.ts',
      "void import('../two/private')",
      'Private module import',
    ],
    [
      'features/two/check.ts',
      "import type { View } from '@/features/one/index'",
      'Undeclared dependency',
    ],
    [
      'features/one/index.ts',
      "export type { View } from './index'",
      'Import cycle',
    ],
  ])('rejects %s with %s', (path, code, message) => {
    expect(
      violations(
        new Map(Object.entries({ ...fixtures, [path]: code })),
        declarations,
      ),
    ).toEqual(expect.arrayContaining([expect.stringContaining(message)]))
  })

  it('accepts explicit public type and dynamic imports', () => {
    const sources = new Map(
      Object.entries({
        ...fixtures,
        'features/one/check.ts':
          "export type { View } from '../two'; void import('@/features/two')",
      }),
    )
    expect(violations(sources, declarations)).toEqual([])
  })
})
