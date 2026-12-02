import { resolve } from 'node:path'

import { defineConfig } from '@playwright/test'

const externalURL = process.env.VERIX_STORYBOOK_URL
const baseURL = externalURL ?? 'http://127.0.0.1:6006'
const output = resolve(import.meta.dirname, '../../artifacts/storybook')

export default defineConfig({
  testDir: './storybook-tests',
  outputDir: resolve(output, 'results'),
  reporter: [['list'], ['junit', { outputFile: resolve(output, 'junit.xml') }]],
  forbidOnly: true,
  use: {
    baseURL,
    browserName: 'chromium',
    reducedMotion: 'reduce',
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
  },
  webServer: externalURL
    ? undefined
    : { command: 'pnpm storybook', url: baseURL, timeout: 60_000 },
})
