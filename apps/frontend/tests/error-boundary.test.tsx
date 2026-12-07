import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { AppErrorBoundary } from '@/app/error-boundary'

function BrokenView(): never {
  throw new Error('render failure')
}

describe('AppErrorBoundary', () => {
  it('renders a recoverable fallback for unhandled render errors', () => {
    const errorSpy = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined)

    render(
      <AppErrorBoundary>
        <BrokenView />
      </AppErrorBoundary>,
    )

    expect(screen.getByText('应用出现异常')).not.toBeNull()
    expect(screen.getByRole('button', { name: '重新加载' })).not.toBeNull()
    errorSpy.mockRestore()
  })
})
