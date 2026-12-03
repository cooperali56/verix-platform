import { useTranslation } from 'react-i18next'
import { Link } from '@tanstack/react-router'
import {
  Activity,
  ArrowUpRight,
  Box,
  Command,
  Folder,
  Grid2X2,
  Layers,
  Sun,
  User,
} from 'lucide-react'

import { can, usePermissions } from '@/features/auth'
import { SystemHealth } from '@/features/system'
import { Button } from '@/components/ui/button'

import { OrbitField } from './orbit-field'
import { useWorkspaceStore } from './store'

export function OverviewPage({ assetCount }: { assetCount: number }) {
  const { t } = useTranslation(['workbench', 'settings'])
  const permissions = usePermissions()
  const openPalette = useWorkspaceStore((state) => state.setPaletteOpen)
  const showHealth = can(permissions, 'system:read')
  const assetRoute = can(permissions, 'frontend_asset:read')
    ? '/frontend-assets'
    : '/components'

  const assetLabel = t(
    assetRoute === '/frontend-assets' ? 'frontendAssets' : 'components',
  )

  return (
    <div className="page orbit-overview">
      <header className="orbit-overview-heading">
        <div>
          <p className="orbit-eyebrow">{t('workbench')}</p>
          <h1 className="page-title">
            {t('overview')}
            <span aria-hidden="true">.</span>
          </h1>
          <p className="page-description">{t('overviewDescription')}</p>
        </div>
        <Link to="/profile" className="orbit-profile-link">
          <User aria-hidden="true" /> {t('profile')}
        </Link>
      </header>
      <div className="orbit-bento" data-system={showHealth}>
        <section
          className="orbit-hero orbit-surface"
          aria-labelledby="orbit-hero-title"
        >
          <OrbitField />
          <div className="orbit-hero-copy">
            <div className="orbit-hero-labels">
              <p className="orbit-eyebrow">{t('orbitIntelligence')}</p>
              <span>{t('copilotDisconnected')}</span>
            </div>
            <h2 id="orbit-hero-title">{t('orbitHeadline')}</h2>
            <p className="orbit-hero-description">{t('orbitDescription')}</p>
          </div>
          <div className="orbit-hero-actions">
            <Button asChild className="orbit-hero-primary">
              <Link to={assetRoute}>
                <Box aria-hidden="true" />
                {assetLabel}
              </Link>
            </Button>
            <Button
              variant="outline"
              className="orbit-hero-secondary"
              onClick={() => openPalette(true)}
            >
              <Command aria-hidden="true" />
              {t('openPalette')}
            </Button>
          </div>
        </section>
        {showHealth && <SystemHealth variant="topology" />}
        <section className="orbit-tile orbit-quick orbit-surface">
          <p className="orbit-eyebrow">{t('tools')}</p>
          <h2>{t('quickActions')}</h2>
          <div>
            <Link to={assetRoute} className="orbit-action">
              <Box aria-hidden="true" />
              {assetLabel}
              <ArrowUpRight aria-hidden="true" />
            </Link>
            <button
              type="button"
              className="orbit-action"
              onClick={() => openPalette(true)}
            >
              <Command aria-hidden="true" />
              {t('palette')}
              <ArrowUpRight aria-hidden="true" />
            </button>
            <Link to="/settings" className="orbit-action">
              <Sun aria-hidden="true" />
              {t('settings:appearance')}
              <ArrowUpRight aria-hidden="true" />
            </Link>
          </div>
        </section>
        <section
          className="orbit-tile orbit-assets orbit-surface"
          aria-label={t('frontendAssets')}
        >
          <div className="orbit-tile-heading">
            <p className="orbit-eyebrow">{t('designSystem')}</p>
            <Layers aria-hidden="true" />
          </div>
          <div className="orbit-asset-matrix" aria-hidden="true">
            {Array.from({ length: 50 }, (_, cell) => (
              <i key={cell} />
            ))}
          </div>
          <div>
            <p className="orbit-asset-count">{assetCount}</p>
            <p className="orbit-asset-caption">{t('registeredAssets')}</p>
          </div>
          <Link to={assetRoute} className="orbit-asset-link">
            {assetLabel} <ArrowUpRight aria-hidden="true" />
          </Link>
        </section>
        <section className="orbit-tile orbit-spaces orbit-surface">
          <div className="orbit-tile-heading">
            <p className="orbit-eyebrow">{t('workspace')}</p>
            <Grid2X2 aria-hidden="true" />
          </div>
          <h2>{t('workspace')}</h2>
          <div>
            {showHealth && (
              <Link
                to="/system-monitoring"
                className="orbit-action"
                data-tone="cyan"
              >
                <Activity aria-hidden="true" />
                {t('systemMonitoring')}
                <ArrowUpRight aria-hidden="true" />
              </Link>
            )}
            <Link to={assetRoute} className="orbit-action" data-tone="lime">
              <Layers aria-hidden="true" />
              {t('frontendAssets')}
              <ArrowUpRight aria-hidden="true" />
            </Link>
            {can(permissions, 'project:read') ? (
              <Link to="/projects" className="orbit-action" data-tone="violet">
                <Folder aria-hidden="true" />
                {t('projects')}
                <ArrowUpRight aria-hidden="true" />
              </Link>
            ) : (
              <Link to="/profile" className="orbit-action" data-tone="violet">
                <User aria-hidden="true" />
                {t('profile')}
                <ArrowUpRight aria-hidden="true" />
              </Link>
            )}
          </div>
        </section>
        <section className="orbit-resource-strip orbit-surface">
          <div>
            <p className="orbit-eyebrow">{t('workbench')}</p>
            <h2>{t('workbenchResources')}</h2>
          </div>
          <div className="orbit-resource-links">
            <Link to="/components">
              <Box aria-hidden="true" />
              {t('components')}
            </Link>
            <button type="button" onClick={() => openPalette(true)}>
              <Command aria-hidden="true" />
              {t('palette')}
            </button>
            <Link to="/settings">
              <Sun aria-hidden="true" />
              {t('settings:appearance')}
            </Link>
          </div>
        </section>
      </div>
    </div>
  )
}
