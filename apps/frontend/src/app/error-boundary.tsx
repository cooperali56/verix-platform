import { useTranslation } from 'react-i18next'
import { Component, type ReactNode } from 'react'

import { Button } from '@/components/ui/button'
import { ErrorState } from '@/components/ui/feedback'

function WorkbenchFailure() {
  const { t } = useTranslation()
  return (
    <main className="page">
      <h1 className="page-title mb-5">{t('unavailable')}</h1>
      <ErrorState>
        <Button variant="outline" onClick={() => window.location.reload()}>
          {t('reload')}
        </Button>
      </ErrorState>
    </main>
  )
}

export class AppErrorBoundary extends Component<
  { children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  render() {
    if (!this.state.failed) return this.props.children
    return <WorkbenchFailure />
  }
}
