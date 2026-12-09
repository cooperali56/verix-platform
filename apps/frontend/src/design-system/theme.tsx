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

export type Theme = 'dark' | 'light'
export type ThemePreference = Theme | 'system' | 'platform'

export const THEME_STORAGE_KEY = 'verix-theme'
export const DEFAULT_THEME: Theme = 'dark'

type ThemeContextValue = {
  theme: Theme
  preference: ThemePreference
  setTheme: (theme: ThemePreference) => void
  previewTheme: (theme: ThemePreference) => void
  clearPreview: () => void
  toggleTheme: () => void
}

const ThemeContext = createContext<ThemeContextValue | null>(null)

export function isTheme(value: unknown): value is Theme {
  return value === 'dark' || value === 'light'
}

export function isThemePreference(value: unknown): value is ThemePreference {
  return isTheme(value) || value === 'system' || value === 'platform'
}

export function resolveTheme(
  preference: ThemePreference,
  platformTheme: Theme | 'system' = DEFAULT_THEME,
): Theme {
  const effective = preference === 'platform' ? platformTheme : preference
  if (effective !== 'system') return effective
  if (typeof window === 'undefined' || !window.matchMedia) return DEFAULT_THEME
  return window.matchMedia('(prefers-color-scheme: light)').matches
    ? 'light'
    : 'dark'
}

export function readThemePreference(): ThemePreference {
  try {
    const stored = window.localStorage.getItem(THEME_STORAGE_KEY)
    if (isThemePreference(stored)) return stored
  } catch {
    /* Storage can be unavailable in private or restricted contexts. */
  }
  return 'platform'
}

export function readStoredTheme(): Theme {
  if (typeof document !== 'undefined') {
    const applied = document.documentElement.dataset.theme
    if (isTheme(applied)) return applied
  }
  try {
    const stored = window.localStorage.getItem(THEME_STORAGE_KEY)
    if (isTheme(stored)) return stored
  } catch {
    /* Storage can be unavailable in private or restricted contexts. */
  }
  return DEFAULT_THEME
}

export function applyTheme(theme: Theme) {
  const root = document.documentElement
  root.dataset.theme = theme
  root.style.colorScheme = theme
  let meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')
  if (!meta) {
    meta = document.createElement('meta')
    meta.name = 'theme-color'
    document.head.append(meta)
  }
  const canvas = getComputedStyle(root)
    .getPropertyValue('--vx-color-bg-canvas')
    .trim()
  if (canvas) meta.content = canvas
}

function persistTheme(theme: ThemePreference) {
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, theme)
  } catch {
    /* Persistence is best-effort; the in-memory theme still applies. */
  }
}

export function ThemeProvider({
  children,
  platformTheme = DEFAULT_THEME,
}: {
  children: ReactNode
  platformTheme?: Theme | 'system'
}) {
  const [preference, setPreferenceState] = useState<ThemePreference>(() =>
    readThemePreference(),
  )
  const [systemTheme, setSystemTheme] = useState<Theme>(() =>
    resolveTheme('system'),
  )
  const [preview, setPreview] = useState<ThemePreference | null>(null)
  const activePreference = preview ?? preference
  const effectivePreference =
    activePreference === 'platform' ? platformTheme : activePreference
  const theme =
    effectivePreference === 'system' ? systemTheme : effectivePreference

  const setTheme = useCallback((next: ThemePreference) => {
    setPreview(null)
    setPreferenceState(next)
    persistTheme(next)
  }, [])

  const previewTheme = useCallback((next: ThemePreference) => {
    setPreview(next)
  }, [])

  const clearPreview = useCallback(() => setPreview(null), [])

  const toggleTheme = useCallback(() => {
    const next = theme === 'dark' ? 'light' : 'dark'
    setPreview(null)
    setPreferenceState(next)
    persistTheme(next)
  }, [theme])

  useEffect(() => {
    if (effectivePreference !== 'system' || !window.matchMedia) return
    const media = window.matchMedia('(prefers-color-scheme: light)')
    const update = () => setSystemTheme(media.matches ? 'light' : 'dark')
    update()
    media.addEventListener('change', update)
    return () => media.removeEventListener('change', update)
  }, [effectivePreference])

  useLayoutEffect(() => {
    applyTheme(theme)
  }, [theme])

  useEffect(() => {
    function onStorage(event: StorageEvent) {
      if (
        event.key !== THEME_STORAGE_KEY ||
        !isThemePreference(event.newValue)
      ) {
        return
      }
      setPreview(null)
      setPreferenceState(event.newValue)
      if (isTheme(event.newValue)) setSystemTheme(event.newValue)
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  const value = useMemo(
    () => ({
      theme,
      preference,
      setTheme,
      previewTheme,
      clearPreview,
      toggleTheme,
    }),
    [setTheme, previewTheme, clearPreview, preference, theme, toggleTheme],
  )

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}

export function useTheme(): ThemeContextValue {
  const context = useContext(ThemeContext)
  if (!context) throw new Error('useTheme must be used inside ThemeProvider.')
  return context
}
