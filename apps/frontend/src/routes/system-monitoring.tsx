import { createFileRoute, redirect } from '@tanstack/react-router'

export const Route = createFileRoute('/system-monitoring')({
  beforeLoad: () => {
    throw redirect({ to: '/platform/monitoring', replace: true })
  },
})
