import { createFileRoute, redirect } from '@tanstack/react-router'

export const Route = createFileRoute('/audit')({
  beforeLoad: () => {
    throw redirect({ to: '/platform/audit', replace: true })
  },
})
