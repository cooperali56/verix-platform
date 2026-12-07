import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { ThemeProvider, ToastProvider } from '@/design-system'
import { DesignPlaygroundPage } from '@/pages/design-playground/design-playground-page'

describe('DesignPlaygroundPage', () => {
  it('renders all design-system sections without runtime errors', () => {
    render(
      <ThemeProvider>
        <ToastProvider>
          <DesignPlaygroundPage />
        </ToastProvider>
      </ThemeProvider>,
    )

    expect(
      screen.getByRole('heading', { name: 'VERIX 设计系统' }),
    ).not.toBeNull()
    expect(screen.getByRole('heading', { name: '色彩与语义' })).not.toBeNull()
    expect(screen.getByRole('heading', { name: '表单控件' })).not.toBeNull()
    expect(screen.getByRole('heading', { name: '空状态与异常' })).not.toBeNull()
  })
})
