import { AuthProvider } from '@/modules/auth'
import {
  PlatformConfigProvider,
  usePlatformConfig,
} from '@/shared/config/platform-config'
import { ThemeProvider, ToastProvider } from '@/design-system'

import { AppErrorBoundary } from './error-boundary'
import { AppRouter } from './router'

function ThemedApp() {
  const { defaultTheme } = usePlatformConfig()
  return (
    <ThemeProvider platformTheme={defaultTheme}>
      <ToastProvider>
        <AuthProvider>
          <AppRouter />
        </AuthProvider>
      </ToastProvider>
    </ThemeProvider>
  )
}

export function App() {
  return (
    <AppErrorBoundary>
      <PlatformConfigProvider>
        <ThemedApp />
      </PlatformConfigProvider>
    </AppErrorBoundary>
  )
}
