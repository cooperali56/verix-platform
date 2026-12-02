import { mkdir, mkdtemp, rm } from 'node:fs/promises'
import { release, tmpdir } from 'node:os'
import { join } from 'node:path'

import { test as base } from '@playwright/test'

export const test = base.extend({
  launchOptions: [
    async ({ browserName, launchOptions }, use) => {
      if (
        browserName !== 'firefox' ||
        process.platform !== 'darwin' ||
        Number.parseInt(release(), 10) < 27
      ) {
        await use(launchOptions)
        return
      }

      // macOS 27 resolves Firefox application data separately from -profile.
      const appData = await mkdtemp(join(tmpdir(), 'verix-firefox-'))
      try {
        // Precreate the standard directories so macOS does not add home-folder ACLs.
        await mkdir(join(appData, 'Desktop'))
        await mkdir(join(appData, 'Documents'))
        await mkdir(join(appData, 'Downloads'))
        await mkdir(join(appData, 'Library', 'Application Support'), {
          recursive: true,
        })
        await use({
          ...launchOptions,
          env: {
            ...(launchOptions.env ?? process.env),
            CFFIXED_USER_HOME: appData,
          },
        })
      } finally {
        await rm(appData, { recursive: true, force: true })
      }
    },
    { scope: 'worker' },
  ],
})

// Workbench regressions exercise layout and system behavior independently of identity.
export const workbenchTest = test.extend({
  page: async ({ page }, use) => {
    await page.route('**/api/v1/identity/refresh', (route) =>
      route.fulfill({
        json: {
          access_token: 'workbench-fixture',
          expires_in: 300,
          user: {
            id: 'workbench-fixture',
            username: 'fixture',
            is_admin: false,
            permissions: ['system:read'],
          },
        },
      }),
    )
    await page.route('**/api/v1/identity/me', (route) =>
      route.fulfill({
        json: {
          id: 'workbench-fixture',
          username: 'fixture',
          is_admin: false,
          permissions: ['system:read'],
        },
      }),
    )
    await page.route('**/api/v1/system/health', (route) =>
      route.fulfill({
        json: {
          status: 'ready',
          dependencies: { postgres: true, redis: true, rabbitmq: true },
        },
      }),
    )
    await page.route('**/api/v1/system/events', (route) =>
      route.fulfill({
        contentType: 'text/event-stream',
        body: 'data: {"sent_at":"2026-11-30T00:00:00Z"}\n\n',
      }),
    )
    await use(page)
  },
})
