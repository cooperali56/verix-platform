import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'

export type Theme = 'light' | 'dark'
export type ThemePreference = Theme | 'system' | 'platform'

export const THEME_STORAGE_KEY = 'verix-theme'

type ThemeContextValue = {
  theme: Theme
  preference: ThemePreference
  setTheme: (next: ThemePreference) => void
  toggleTheme: () => void
}

const ThemeContext = createContext<ThemeContextValue | null>(null)

function systemTheme(): Theme {
  if (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-color-scheme: dark)').matches
  ) {
    return 'dark'
  }
  return 'light'
}

function readStoredPreference(): ThemePreference | null {
  try {
    const stored = window.localStorage.getItem(THEME_STORAGE_KEY)
    if (stored === 'light' || stored === 'dark' || stored === 'system') {
      return stored
    }
  } catch {
    // Storage may be unavailable in private browsing.
  }
  return null
}

function resolveTheme(preference: Theme | 'system'): Theme {
  return preference === 'system' ? systemTheme() : preference
}

export function ThemeProvider({
  children,
  platformTheme = 'light',
}: {
  children: ReactNode
  platformTheme?: Theme | 'system'
}) {
  const [stored, setStored] = useState<Theme | 'system' | null>(() => {
    const pref = readStoredPreference()
    return pref === 'platform' ? null : pref
  })
  const [system, setSystem] = useState<Theme>(() => systemTheme())

  const effectivePreference: Theme | 'system' = stored ?? platformTheme
  const preference: ThemePreference = effectivePreference
  const theme: Theme =
    effectivePreference === 'system' ? system : effectivePreference

  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return
    const media = window.matchMedia('(prefers-color-scheme: dark)')
    const onChange = () => setSystem(media.matches ? 'dark' : 'light')
    media.addEventListener('change', onChange)
    return () => media.removeEventListener('change', onChange)
  }, [])

  useLayoutEffect(() => {
    document.documentElement.dataset.theme = theme
    document.documentElement.style.colorScheme = theme
  }, [theme])

  const setTheme = useCallback((next: ThemePreference) => {
    if (next === 'platform') {
      setStored(null)
      try {
        window.localStorage.removeItem(THEME_STORAGE_KEY)
      } catch {
        // Ignore storage failures.
      }
      return
    }
    setStored(next)
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, next)
    } catch {
      // Ignore storage failures.
    }
  }, [])

  const toggleTheme = useCallback(() => {
    const current = resolveTheme(stored ?? platformTheme)
    setTheme(current === 'light' ? 'dark' : 'light')
  }, [platformTheme, setTheme, stored])

  const value = useMemo<ThemeContextValue>(
    () => ({ theme, preference, setTheme, toggleTheme }),
    [preference, setTheme, theme, toggleTheme],
  )

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext)
  if (!ctx) {
    throw new Error('useTheme must be used within ThemeProvider.')
  }
  return ctx
}
