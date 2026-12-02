import { createFileRoute } from '@tanstack/react-router'

import { OverviewPage } from '@/features/workbench'

export const Route = createFileRoute('/')({ component: OverviewPage })
