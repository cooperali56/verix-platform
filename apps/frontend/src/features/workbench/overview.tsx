import { useTranslation } from 'react-i18next'
import { Link } from '@tanstack/react-router'
import { ArrowRight, Box, Command, Sun } from 'lucide-react'

import { can, usePermissions } from '@/features/auth'
import { SystemHealth } from '@/features/system'
import { Button } from '@/components/ui/button'

import { useWorkspaceStore } from './store'

const rowClass =
  'tool-row grid w-full grid-cols-[2.4rem_minmax(0,1fr)_1.25rem] items-center rounded-md text-left'

export function OverviewPage() {
  const { t } = useTranslation(['workbench', 'settings'])
  const permissions = usePermissions()
  const openPalette = useWorkspaceStore((state) => state.setPaletteOpen)

  return (
    <div className="page page-layout-dashboard">
      <h1 className="page-title">{t('overview')}</h1>
      <p className="page-description">{t('overviewDescription')}</p>
      <div className="page-actions flex flex-wrap">
        <Button asChild size="lg">
          <Link to="/components">{t('browseComponents')}</Link>
        </Button>
        <Button size="lg" variant="outline" onClick={() => openPalette(true)}>
          {t('openPalette')}
        </Button>
        <Button asChild size="lg" variant="outline">
          <Link to="/profile">{t('profile')}</Link>
        </Button>
      </div>
      <div className="page-section dashboard-grid">
        <section
          className="page-section page-card rounded-lg border"
          aria-labelledby="workbench-tools"
        >
          <h2 id="workbench-tools" className="section-title px-2">
            {t('tools')}
          </h2>
          <ul className="divide-y">
            <li>
              <Link to="/components" className={rowClass}>
                <Box aria-hidden="true" className="size-7" strokeWidth={1.75} />
                <span className="grid gap-1">
                  <span className="font-semibold">{t('components')}</span>
                  <span className="text-sm text-muted-foreground">
                    {t('componentsDescription')}
                  </span>
                </span>
                <ArrowRight aria-hidden="true" className="size-5" />
              </Link>
            </li>
            <li>
              <button
                type="button"
                className={rowClass}
                onClick={() => openPalette(true)}
              >
                <Command
                  aria-hidden="true"
                  className="size-7"
                  strokeWidth={1.75}
                />
                <span className="grid gap-1">
                  <span className="font-semibold">{t('palette')}</span>
                  <span className="text-sm text-muted-foreground">
                    {t('commandsDescription')}
                  </span>
                </span>
                <ArrowRight aria-hidden="true" className="size-5" />
              </button>
            </li>
            <li>
              <Link to="/settings" className={rowClass}>
                <Sun aria-hidden="true" className="size-7" strokeWidth={1.75} />
                <span className="grid gap-1">
                  <span className="font-semibold">
                    {t('settings:appearance')}
                  </span>
                  <span className="text-sm text-muted-foreground">
                    {t('appearanceDescription')}
                  </span>
                </span>
                <ArrowRight aria-hidden="true" className="size-5" />
              </Link>
            </li>
          </ul>
        </section>
        {can(permissions, 'system:read') && <SystemHealth />}
      </div>
    </div>
  )
}
