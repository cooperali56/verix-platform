import { mkdir, mkdtemp, rm } from 'node:fs/promises'
import { release, tmpdir } from 'node:os'
import { join } from 'node:path'

import { test as base } from '@playwright/test'

/**
 * macOS 27 resolves Firefox application data separately from the `-profile`
 * directory. Give Firefox its own home directory so headless startup can find
 * the profile, while pre-creating standard folders to avoid home ACLs.
 */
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

      const appData = await mkdtemp(join(tmpdir(), 'verix-firefox-'))
      try {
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
            // The desktop sandbox used by local macOS runs blocks Firefox's
            // content/RDD/GMP sandboxes. Browser-process isolation stays on.
            MOZ_DISABLE_CONTENT_SANDBOX: '1',
            MOZ_DISABLE_RDD_SANDBOX: '1',
            MOZ_DISABLE_GMP_SANDBOX: '1',
          },
        })
      } finally {
        await rm(appData, { recursive: true, force: true })
      }
    },
    { scope: 'worker' },
  ],
})
