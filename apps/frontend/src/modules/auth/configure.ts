import { configureApiSession } from '@/shared/api/client'

import { authSession } from './session'

configureApiSession({
  getAccessToken: authSession.getAccessToken,
  onUnauthorized: authSession.handleUnauthorized,
})
