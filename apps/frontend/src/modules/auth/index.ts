export { AuthProvider, useAuth } from './auth-provider'
export { RequireAuth, type RequireAuthProps } from './guard'
export {
  RequirePermission,
  type RequirePermissionProps,
} from './permission-guard'
export { hasPermission } from './permissions'
export {
  authSession,
  createAuthSession,
  type AuthSession,
  type AuthState,
} from './session'
export type { AuthGrant, AuthUser, Credentials } from './api'
export { DEFAULT_AUTH_REDIRECT, safeAuthRedirect } from './redirect'
