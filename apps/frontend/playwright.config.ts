import { resolve } from 'node:path'

import { defineConfig } from '@playwright/test'

const externalURL = process.env.VERIX_E2E_URL
const baseURL = externalURL ?? 'http://127.0.0.1:41745'
const visualUpdate = process.env.VERIX_VISUAL_UPDATE === '1'
const evidence = resolve(
  import.meta.dirname,
  '../../artifacts',
  process.env.VERIX_VISUAL === '1' ? 'visual' : 'playwright',
)

const browserProjects = (['chromium', 'firefox', 'webkit'] as const).map(
  (browserName) => ({
    name: browserName,
    testIgnore: '**/*visual.spec.ts',
    use: { browserName },
  }),
)

export default defineConfig({
  testDir: './e2e',
  projects: [
    ...browserProjects,
    {
      name: 'visual',
      testMatch: '**/*visual.spec.ts',
      use: { browserName: 'chromium', viewport: { width: 1440, height: 900 } },
    },
  ],
  retries: 0,
  workers: process.env.CI ? 2 : 2,
  forbidOnly: true,
  // Only the manual Linux baseline workflow sets this; normal CI never updates.
  updateSnapshots: visualUpdate ? 'all' : 'none',
  snapshotPathTemplate: '{testDir}/visual-baselines/{platform}/{arg}{ext}',
  outputDir: resolve(evidence, 'results'),
  reporter: [
    ['list'],
    ['html', { outputFolder: resolve(evidence, 'html'), open: 'never' }],
  ],
  expect: {
    toHaveScreenshot: {
      animations: 'disabled',
      caret: 'hide',
      maxDiffPixelRatio: 0.002,
    },
  },
  use: {
    baseURL,
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 1,
    colorScheme: 'dark',
    locale: 'zh-CN',
    timezoneId: 'Asia/Shanghai',
    reducedMotion: 'reduce',
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
  },
  webServer: externalURL
    ? undefined
    : {
        command: 'pnpm dev --port 41745 --strictPort',
        url: baseURL,
        reuseExistingServer: !process.env.CI,
        timeout: 120_000,
      },
})
