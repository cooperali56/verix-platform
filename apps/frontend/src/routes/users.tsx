import { createFileRoute, redirect } from '@tanstack/react-router'

import { validateUsersSearch } from './identity.users'

export const Route = createFileRoute('/users')({
  validateSearch: validateUsersSearch,
  beforeLoad: ({ search }) => {
    throw redirect({ to: '/identity/users', search, replace: true })
  },
})
