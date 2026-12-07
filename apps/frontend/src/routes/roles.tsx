import { createFileRoute, redirect } from '@tanstack/react-router'

export const Route = createFileRoute('/roles')({
  beforeLoad: ({ location }) => {
    throw redirect({
      to:
        location.hash === 'permission-matrix'
          ? '/identity/permissions'
          : '/identity/roles',
      replace: true,
    })
  },
})
