// @vitest-environment node

import { readFileSync, readdirSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { ESLint } from 'eslint'
import ts from 'typescript'
import { describe, expect, it } from 'vitest'

const frontend = resolve(import.meta.dirname, '..')
const sourceRoot = join(frontend, 'src')
const stylesheet = 'design-system/styles.css'
const rawColor =
  /#(?:[\da-f]{8}|[\da-f]{6}|[\da-f]{4}|[\da-f]{3})\b|\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color)\(/i
const colorProperty =
  /^(?:--[\w-]+|\w*color|background|border\w*|outline|fill|stroke|boxShadow|textShadow)$/i
const paletteUtility =
  /(?:^|[\s:])!?((?:bg|text|border(?:-[xytrblse])?|ring(?:-offset)?|outline|fill|stroke|divide|shadow|accent|caret|decoration|from|via|to)-(?:black|white|(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-\d{2,3}))(?=$|[\s/!])/g

function styleViolations(path: string, source: string) {
  if (path.endsWith('.css')) {
    let css = source.replace(/\/\*[\s\S]*?\*\//g, '')
    if (path === stylesheet) {
      // The base palette and dark overrides own the concrete theme values.
      css = css.replace(
        /(?:^|\n)(?::root(?:\s*,\s*\[data-theme=['"]light['"]\])?|\[data-theme=['"]dark['"]\])\s*\{[^{}]*\}/g,
        (block) => block.replace(/(--[\w-]+\s*):[^;]+;/g, '$1: var(--token);'),
      )
    }
    return [...css.matchAll(/(?:^|[;{])\s*([\w-]+)\s*:\s*([^{};]+)/g)]
      .filter(([, , value]) => containsColorLiteral(value ?? ''))
      .map(([, property, value]) => `${path}: ${property}: ${value?.trim()}`)
  }

  const file = ts.createSourceFile(path, source, ts.ScriptTarget.ESNext, true)
  const errors: string[] = []
  let legacyDestructiveForeground = path === 'components/ui/button.tsx'
  function visit(node: ts.Node) {
    if (ts.isStringLiteralLike(node) || ts.isTemplateLiteralToken(node)) {
      const { text } = node
      const { line } = file.getLineAndCharacterOfPosition(node.getStart(file))
      const parent = node.parent
      const property =
        ts.isJsxAttribute(parent) || ts.isPropertyAssignment(parent)
          ? parent.name.getText(file).replace(/^['"]|['"]$/g, '')
          : ''
      if (
        (colorProperty.test(property) && containsColorLiteral(text)) ||
        [...text.matchAll(/\[([^\][]+)\]/g)].some(([, value]) =>
          containsColorLiteral(value ?? ''),
        )
      ) {
        errors.push(`${path}:${line + 1}: inline color literal`)
      }
      for (const [, utility] of text.matchAll(paletteUtility)) {
        if (
          legacyDestructiveForeground &&
          utility === 'text-white' &&
          text.includes('bg-destructive text-white ')
        ) {
          // The approved destructive button palette has a fixed foreground.
          legacyDestructiveForeground = false
        } else {
          errors.push(
            `${path}:${line + 1}: Tailwind palette utility ${utility}`,
          )
        }
      }
    }
    ts.forEachChild(node, visit)
  }
  visit(file)
  return errors
}

function containsColorLiteral(value: string) {
  return rawColor.test(value.replace(/\burl\([^)]*\)/gi, ''))
}

function catalogViolations(files: readonly string[], catalog: string) {
  const links = new Set(
    [
      ...catalog.matchAll(
        /\]\(\.\.\/\.\.\/apps\/frontend\/src\/components\/ui\/([^/)]+\.tsx?)\)/g,
      ),
    ].map(([, file]) => file!),
  )
  return [
    ...files
      .filter((path) => !path.endsWith('.stories.tsx') && !links.has(path))
      .map((path) => `Undocumented shared component: ${path}`),
    ...[...links]
      .filter((path) => !files.includes(path))
      .map((path) => `Missing shared component source: ${path}`),
  ]
}

describe('UI governance', () => {
  it('keeps concrete color values in the theme and uses semantic styles in app source', () => {
    const paths = readdirSync(sourceRoot, { recursive: true, encoding: 'utf8' })
    const errors = paths
      .filter(
        (path) =>
          /\.(?:tsx?|css)$/.test(path) &&
          !path.startsWith('api/generated/') &&
          path !== 'routeTree.gen.ts',
      )
      .flatMap((path) =>
        styleViolations(path, readFileSync(join(sourceRoot, path), 'utf8')),
      )
    expect(errors).toEqual([])
  })

  it.each([
    ['features/example/view.tsx', '<p style={{ color: "#ab12cd" }} />'],
    [
      'features/example/view.tsx',
      '<p className="hover:bg-[oklch(0.1_0_0)]" />',
    ],
    ['features/example/view.tsx', '<svg fill="#ab12cd" />'],
    ['features/example/view.tsx', '<p className="dark:ring-red-500/20" />'],
    ['features/example/view.css', '.example { border-color: hsl(0 10% 20%); }'],
    [stylesheet, '.example { --icon-color: #fff; }'],
  ])('rejects unreviewed color declarations in %s', (path, source) => {
    expect(styleViolations(path, source)).toEqual([
      expect.stringContaining(path),
    ])
  })

  it('accepts semantic classes, CSS variables, and concrete palette declarations', () => {
    expect(
      styleViolations(
        'features/example/view.tsx',
        '<a href="#add" className="hover:bg-primary text-primary-foreground [stroke:var(--brand)]" />',
      ),
    ).toEqual([])
    expect(
      styleViolations(
        stylesheet,
        ':root,\n[data-theme="light"] { --foreground: #fff; }\n[data-theme="dark"] { --foreground: rgb(255 255 255); }\n.a { color: var(--foreground); }',
      ),
    ).toEqual([])
  })

  it('rejects palette literals in mixed and descendant selectors', () => {
    expect(
      styleViolations(stylesheet, ':root, .view { --foreground: #fff; }'),
    ).toHaveLength(1)
    expect(
      styleViolations(
        stylesheet,
        "[data-theme='dark'] .view { --foreground: #fff; }",
      ),
    ).toHaveLength(1)
    expect(
      styleViolations(stylesheet, "[data-theme='dark'] { color: #fff; }"),
    ).toHaveLength(1)
  })

  it('rejects direct primitive imports in features while allowing shared wrappers', async () => {
    const linter = new ESLint({ cwd: frontend })
    const code =
      "import 'radix-ui'; import '@radix-ui/react-dialog'; import 'cmdk'"
    const imports = (filePath: string) =>
      linter
        .lintText(code, { filePath })
        .then(([result]) =>
          result?.messages.filter(
            ({ ruleId }) => ruleId === 'no-restricted-imports',
          ),
        )
    expect(await imports('src/features/auth/login-page.tsx')).toHaveLength(3)
    expect(await imports('src/components/ui/dialog.tsx')).toEqual([])
  })

  it('documents each shared component source and points to existing files', () => {
    const uiRoot = join(sourceRoot, 'components/ui')
    const files = readdirSync(uiRoot).filter((path) => /\.tsx?$/.test(path))
    const catalog = readFileSync(
      resolve(frontend, '../../docs/design/COMPONENTS.md'),
      'utf8',
    )
    expect(catalogViolations(files, catalog)).toEqual([])
  })

  it('rejects uncatalogued source and stale catalog links', () => {
    expect(
      catalogViolations(
        ['prototype.tsx', 'prototype.stories.tsx'],
        '[Removed](../../apps/frontend/src/components/ui/removed.tsx)',
      ),
    ).toEqual([
      'Undocumented shared component: prototype.tsx',
      'Missing shared component source: removed.tsx',
    ])
  })
})
