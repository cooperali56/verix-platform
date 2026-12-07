import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'

import {
  THEME_STORAGE_KEY,
  ThemeProvider,
  ThemeToggle,
  readStoredTheme,
  useTheme,
} from '@/design-system'

function ThemeProbe() {
  const { theme } = useTheme()
  return <output aria-label="当前主题">{theme}</output>
}

describe('theme system', () => {
  beforeEach(() => {
    window.localStorage.clear()
    document.documentElement.dataset.theme = 'dark'
  })

  it('defaults to dark when no preference is stored', () => {
    expect(readStoredTheme()).toBe('dark')
  })

  it('reads the applied theme before the stored preference', () => {
    document.documentElement.dataset.theme = 'light'
    window.localStorage.setItem(THEME_STORAGE_KEY, 'dark')
    expect(readStoredTheme()).toBe('light')
  })

  it('toggles, applies and persists the light theme', async () => {
    const user = userEvent.setup()
    render(
      <ThemeProvider>
        <ThemeProbe />
        <ThemeToggle />
      </ThemeProvider>,
    )

    expect(screen.getByLabelText('当前主题').textContent).toBe('dark')
    await user.click(screen.getByRole('button', { name: '切换到浅色主题' }))

    expect(document.documentElement.dataset.theme).toBe('light')
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe('light')
    expect(screen.getByLabelText('当前主题').textContent).toBe('light')
    expect(
      screen.getByRole('button', { name: '切换到深色主题' }),
    ).not.toBeNull()
  })
})
