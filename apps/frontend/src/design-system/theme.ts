import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export const themeOptions = ['light', 'dark', 'system'] as const
export type ThemePreference = (typeof themeOptions)[number]
export type ColorTheme = Exclude<ThemePreference, 'system'>

type ThemeState = {
  preference: ThemePreference
  personal: boolean
  setPreference: (preference: ThemePreference) => void
}

export const useThemeStore = create<ThemeState>()(
  persist(
    (set) => ({
      preference: 'system',
      personal: false,
      setPreference: (preference) => set({ preference, personal: true }),
    }),
    {
      name: 'verix-theme',
      partialize: (state) =>
        state.personal ? { preference: state.preference } : {},
      merge: (stored, current) => {
        const value = (stored as { preference?: unknown } | undefined)
          ?.preference
        const preference = themeOptions.find((option) => option === value)
        return preference ? { ...current, preference, personal: true } : current
      },
    },
  ),
)

export function applyDefaultTheme(preference: ThemePreference) {
  const store = useThemeStore
  if (!store.getState().personal && store.getState().preference !== preference)
    store.setState({ preference })
}

export function resolveTheme(
  preference: ThemePreference,
  prefersDark: boolean,
): ColorTheme {
  return preference === 'system' ? (prefersDark ? 'dark' : 'light') : preference
}

export function mountTheme(
  scope: HTMLElement,
  media: MediaQueryList,
): () => void {
  const apply = () => {
    scope.dataset.theme = resolveTheme(
      useThemeStore.getState().preference,
      media.matches,
    )
  }
  apply()
  media.addEventListener('change', apply)
  const unsubscribe = useThemeStore.subscribe(apply)
  return () => {
    unsubscribe()
    media.removeEventListener('change', apply)
  }
}
