import { createFileRoute, redirect } from '@tanstack/react-router'

export const Route = createFileRoute('/platform/operations/monitoring')({
  beforeLoad: () => {
    throw redirect({ to: '/platform/monitoring', replace: true })
  },
})
