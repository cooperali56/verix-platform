import { createFileRoute } from '@tanstack/react-router'

import { RecoveryPage } from '@/features/accounts'

export const Route = createFileRoute('/recover')({ component: RecoveryPage })
