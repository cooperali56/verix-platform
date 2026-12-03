import { createFileRoute } from '@tanstack/react-router'
import { lazy, Suspense } from 'react'

import { LoadingState } from '@/components/ui/feedback'
import {
  AccessDenied,
  can,
  syncPrincipal,
  usePermissions,
} from '@/features/auth'
import type { AssetSection } from '@/features/frontend-assets'

const FrontendAssetsPage = lazy(() =>
  import('@/features/frontend-assets').then((module) => ({
    default: module.FrontendAssetsPage,
  })),
)

const sections = [
  'overview',
  'design',
  'components',
  'layouts',
  'visualization',
  'motion',
  'patterns',
  'pages',
  'guidelines',
] as const

function ProtectedFrontendAssets() {
  const permissions = usePermissions()
  const { section, asset } = Route.useSearch()
  return can(permissions, 'frontend_asset:read') ? (
    <Suspense
      fallback={
        <div className="page">
          <LoadingState />
        </div>
      }
    >
      <FrontendAssetsPage section={section} assetId={asset} />
    </Suspense>
  ) : (
    <AccessDenied />
  )
}

function validateAssetSearch(search: Record<string, unknown>): {
  section: AssetSection
  asset?: string
} {
  return {
    section:
      sections.find((section) => section === search.section) ?? 'overview',
    asset:
      typeof search.asset === 'string' && search.asset.length <= 160
        ? search.asset
        : undefined,
  }
}

export const Route = createFileRoute('/frontend-assets')({
  beforeLoad: ({ preload }) => {
    if (!preload) return syncPrincipal()
  },
  validateSearch: validateAssetSearch,
  component: ProtectedFrontendAssets,
})
