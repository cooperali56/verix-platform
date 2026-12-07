import { createFileRoute } from '@tanstack/react-router'

import { assetCount } from '@/design-system/asset-inventory'
import { OverviewPage } from '@/features/workbench'

export const Route = createFileRoute('/')({
  component: Home,
})

function Home() {
  const { workspacePages } = Route.useRouteContext()
  return <OverviewPage assetCount={assetCount} pages={workspacePages} />
}
