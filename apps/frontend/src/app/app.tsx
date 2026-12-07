import { AuthProvider } from '@/modules/auth'
import { ThemeProvider, ToastProvider } from '@/design-system'

import { AppErrorBoundary } from './error-boundary'
import { AppRouter } from './router'

export function App() {
  return (
    <AppErrorBoundary>
      <ThemeProvider>
        <ToastProvider>
          <AuthProvider>
            <AppRouter />
          </AuthProvider>
        </ToastProvider>
      </ThemeProvider>
    </AppErrorBoundary>
  )
}
