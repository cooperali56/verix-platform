import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export const densityOptions = [
  'auto',
  'compact',
  'standard',
  'comfortable',
] as const
export type Density = (typeof densityOptions)[number]

export const useDensityStore = create<{
  density: Density
  setDensity: (density: Density) => void
  personal: boolean
}>()(
  persist(
    (set) => ({
      density: 'auto',
      personal: false,
      setDensity: (density) => set({ density, personal: true }),
    }),
    {
      name: 'verix-density',
      partialize: (state) => (state.personal ? { density: state.density } : {}),
      merge: (stored, current) => {
        const value = (stored as { density?: unknown } | undefined)?.density
        const density = densityOptions.find((option) => option === value)
        return density ? { ...current, density, personal: true } : current
      },
    },
  ),
)

export function applyDefaultDensity(density: Density) {
  const store = useDensityStore
  if (!store.getState().personal && store.getState().density !== density)
    store.setState({ density })
}
