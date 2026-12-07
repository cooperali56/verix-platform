import { Component, type ErrorInfo, type ReactNode } from 'react'

import { Button, ErrorState } from '@/design-system'

import styles from './error-boundary.module.css'

type State = { hasError: boolean }

export class AppErrorBoundary extends Component<
  { children: ReactNode },
  State
> {
  state: State = { hasError: false }

  static getDerivedStateFromError(): State {
    return { hasError: true }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Unhandled application error', error, info.componentStack)
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className={styles.page}>
          <ErrorState
            title="应用出现异常"
            description="页面未能正常渲染。请重新加载；如果问题持续，请联系维护者。"
            action={
              <Button type="button" onClick={() => window.location.reload()}>
                重新加载
              </Button>
            }
          />
        </div>
      )
    }
    return this.props.children
  }
}
