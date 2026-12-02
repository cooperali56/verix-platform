import js from '@eslint/js'
import boundaries from 'eslint-plugin-boundaries'
import jsxA11y from 'eslint-plugin-jsx-a11y'
import reactHooks from 'eslint-plugin-react-hooks'
import globals from 'globals'
import tseslint from 'typescript-eslint'

const typed = ['**/*.{ts,tsx}']
const isType = (type) => ({ element: { type } })
const dependencyRule = (from, allow) => ({ from: isType(from), allow })

export default tseslint.config(
  {
    ignores: [
      'dist/**',
      'storybook-static/**',
      'test-results/**',
      'playwright-report/**',
      'src/routeTree.gen.ts',
      'src/api/generated/**',
    ],
  },
  {
    files: typed,
    extends: [js.configs.recommended, ...tseslint.configs.recommended],
    languageOptions: { globals: { ...globals.browser, ...globals.node } },
  },
  {
    files: ['**/*.tsx'],
    extends: [
      reactHooks.configs.flat.recommended,
      jsxA11y.flatConfigs.recommended,
    ],
  },
  {
    files: ['src/**/*.{ts,tsx}'],
    ignores: ['src/components/ui/**'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: [
                'radix-ui',
                'radix-ui/**',
                '@radix-ui/**',
                'cmdk',
                'cmdk/**',
              ],
              message: 'Use the shared control in src/components/ui.',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['src/**/*.{ts,tsx}'],
    plugins: { boundaries },
    settings: {
      'boundaries/root-path': import.meta.dirname,
      'import/resolver': { typescript: { project: './tsconfig.json' } },
      'boundaries/elements': [
        { type: 'entry', pattern: 'src/main.tsx', mode: 'file' },
        { type: 'entry', pattern: 'src/vite-env.d.ts', mode: 'file' },
        { type: 'route-tree', pattern: 'src/routeTree.gen.ts', mode: 'file' },
        {
          type: 'feature',
          pattern: 'src/features/*',
          mode: 'folder',
          capture: ['feature'],
        },
        { type: 'route', pattern: 'src/routes', mode: 'folder' },
        { type: 'app', pattern: 'src/app', mode: 'folder' },
        ...['components', 'design-system', 'api', 'hooks', 'i18n', 'lib'].map(
          (directory) => ({
            type: 'shared',
            pattern: `src/${directory}`,
            mode: 'folder',
          }),
        ),
      ],
    },
    rules: {
      'boundaries/no-unknown-files': 'error',
      'boundaries/no-unknown-dependencies': 'error',
      'boundaries/dependencies': [
        'error',
        {
          default: 'disallow',
          checkUnknownLocals: true,
          policies: [
            dependencyRule('entry', { to: isType(['app', 'shared']) }),
            dependencyRule('app', {
              to: isType(['app', 'route-tree', 'shared']),
            }),
            dependencyRule('route', { to: isType(['route', 'shared']) }),
            dependencyRule('feature', { to: isType('shared') }),
            dependencyRule('shared', { to: isType('shared') }),
            {
              from: isType(['app', 'route', 'feature']),
              allow: {
                to: {
                  element: {
                    type: 'feature',
                    fileInternalPath: 'index.{ts,tsx}',
                  },
                },
              },
            },
          ],
        },
      ],
    },
  },
)
