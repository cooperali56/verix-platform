import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'

import { THEME_STORAGE_KEY, ThemeProvider, ThemeToggle } from '@/design-system'

describe('VERIX Atelier theme', () => {
  beforeEach(() => {
    window.localStorage.clear()
    document.documentElement.dataset.theme = ''
  })

  it('defaults to light alabaster theme and toggles to dark carbon studio', async () => {
    const user = userEvent.setup()
    render(
      <ThemeProvider>
        <ThemeToggle />
      </ThemeProvider>,
    )

    expect(document.documentElement.dataset.theme).toBe('light')
    const button = screen.getByRole('button', { name: '切换到深色模式' })
    await user.click(button)

    expect(document.documentElement.dataset.theme).toBe('dark')
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark')
    expect(
      screen.getByRole('button', { name: '切换到浅色模式' }),
    ).not.toBeNull()
  })
})
