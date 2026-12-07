import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useSyncExternalStore,
  type ReactNode,
} from 'react'

import { authSession, type AuthSession, type AuthState } from './session'

type AuthContextValue = {
  state: AuthState
  retry: () => Promise<void>
  login: AuthSession['login']
  logout: AuthSession['logout']
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({
  children,
  session = authSession,
}: {
  children: ReactNode
  session?: AuthSession
}) {
  const state = useSyncExternalStore(
    session.subscribe,
    session.getSnapshot,
    session.getSnapshot,
  )

  useEffect(() => {
    void session.initialize()
  }, [session])

  const value = useMemo(
    () => ({
      state,
      retry: session.retry,
      login: session.login,
      logout: session.logout,
    }),
    [session, state],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth must be used inside AuthProvider.')
  return context
}
