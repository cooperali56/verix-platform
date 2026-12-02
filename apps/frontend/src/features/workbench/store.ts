import type { Layout } from 'react-resizable-panels'
import { create } from 'zustand'
import { persist } from 'zustand/middleware'

type WorkspaceState = {
  railCollapsed: boolean
  copilotOpen: boolean
  layout?: Layout
  paletteOpen: boolean
  toggleRail: () => void
  setCopilotOpen: (open: boolean) => void
  setLayout: (layout: Layout) => void
  setPaletteOpen: (open: boolean) => void
}

export const useWorkspaceStore = create<WorkspaceState>()(
  persist(
    (set) => ({
      railCollapsed: false,
      copilotOpen: true,
      paletteOpen: false,
      toggleRail: () =>
        set((state) => ({ railCollapsed: !state.railCollapsed })),
      setCopilotOpen: (copilotOpen) => set({ copilotOpen }),
      setLayout: (layout) => set({ layout }),
      setPaletteOpen: (paletteOpen) => set({ paletteOpen }),
    }),
    {
      name: 'verix-workspace',
      version: 2,
      migrate: (persisted, version) => {
        const { railCollapsed, copilotOpen, layout } = (persisted ??
          {}) as Partial<
          Pick<WorkspaceState, 'railCollapsed' | 'copilotOpen' | 'layout'>
        >
        const oldDefault =
          version === 0 && layout?.workspace === 67 && layout.copilot === 33
        return {
          railCollapsed: typeof railCollapsed === 'boolean' && railCollapsed,
          copilotOpen: typeof copilotOpen === 'boolean' ? copilotOpen : true,
          layout: oldDefault ? undefined : layout,
        }
      },
      partialize: ({ railCollapsed, copilotOpen, layout }) => ({
        railCollapsed,
        copilotOpen,
        layout,
      }),
    },
  ),
)
