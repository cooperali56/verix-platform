import { createFileRoute } from '@tanstack/react-router'

import { assetCount } from '@/design-system/asset-inventory'
import { OverviewPage } from '@/features/workbench'

export const Route = createFileRoute('/')({
  component: () => <OverviewPage assetCount={assetCount} />,
})
