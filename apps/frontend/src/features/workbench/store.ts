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
      version: 3,
      migrate: (persisted, version) => {
        const { railCollapsed, copilotOpen, layout } = (persisted ??
          {}) as Partial<
          Pick<WorkspaceState, 'railCollapsed' | 'copilotOpen' | 'layout'>
        >
        const oldDefault =
          version === 0 && layout?.workspace === 67 && layout.copilot === 33
        return {
          // v3 expands the rail by default; earlier saved values came from
          // the previous collapsed default, so they are not carried over.
          railCollapsed:
            version >= 3 && typeof railCollapsed === 'boolean'
              ? railCollapsed
              : false,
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
