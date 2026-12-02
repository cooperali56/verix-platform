import { resolve } from 'node:path'

import { defineConfig } from '@playwright/test'

const externalURL = process.env.VERIX_E2E_URL
const baseURL = externalURL ?? 'http://127.0.0.1:41745'
const browserProjects = (['chromium', 'firefox', 'webkit'] as const).map(
  (browserName) => ({
    name: browserName,
    testIgnore: '**/visual.spec.ts',
    use: { browserName },
  }),
)
const evidence = resolve(
  import.meta.dirname,
  '../../artifacts',
  process.env.VERIX_VISUAL_REPORT === '1' ? 'visual' : 'playwright',
)

export default defineConfig({
  testDir: './e2e',
  projects: [
    ...browserProjects,
    {
      name: 'visual',
      testMatch: '**/visual.spec.ts',
      use: { browserName: 'chromium', viewport: { width: 1366, height: 768 } },
    },
  ],
  retries: 0,
  workers: process.env.CI ? 2 : 3,
  forbidOnly: true,
  updateSnapshots: 'none',
  snapshotPathTemplate: '{testDir}/visual-baselines/{platform}/{arg}{ext}',
  outputDir: resolve(evidence, 'results'),
  reporter: [
    ['list'],
    ['junit', { outputFile: resolve(evidence, 'junit.xml') }],
    ['html', { outputFolder: resolve(evidence, 'html'), open: 'never' }],
  ],
  use: {
    baseURL,
    viewport: { width: 1536, height: 1024 },
    colorScheme: 'light',
    reducedMotion: 'reduce',
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
  },
  webServer: externalURL
    ? undefined
    : {
        command: 'pnpm dev --port 41745 --strictPort',
        url: baseURL,
        timeout: 60_000,
      },
})
