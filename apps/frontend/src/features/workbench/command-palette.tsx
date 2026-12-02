import { useTranslation } from 'react-i18next'
import { useNavigate } from '@tanstack/react-router'
import { PanelLeft } from 'lucide-react'
import type { RefObject } from 'react'

import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@/components/ui/dialog'

import type { ProjectLocation, WorkspacePage } from './navigation'
import { useWorkspaceStore } from './store'

export function CommandPalette({
  searchButton,
  canExpandRail,
  pages,
  project,
}: {
  searchButton: RefObject<HTMLButtonElement | null>
  canExpandRail: boolean
  pages: readonly WorkspacePage[]
  project?: ProjectLocation
}) {
  const { t } = useTranslation('workbench')
  const open = useWorkspaceStore((state) => state.paletteOpen)
  const setOpen = useWorkspaceStore((state) => state.setPaletteOpen)
  const toggleRail = useWorkspaceStore((state) => state.toggleRail)
  const navigate = useNavigate()

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent
        className="gap-0 overflow-hidden p-0 sm:max-w-xl"
        onCloseAutoFocus={(event) => {
          event.preventDefault()
          searchButton.current?.focus()
        }}
      >
        <DialogTitle className="sr-only">{t('palette')}</DialogTitle>
        <DialogDescription className="sr-only">
          {t('paletteDescription')}
        </DialogDescription>
        <Command label={t('paletteLabel')}>
          <CommandInput placeholder={t('paletteInput')} />
          <CommandList>
            <CommandEmpty>{t('paletteEmpty')}</CommandEmpty>
            <CommandGroup heading={t('palettePages')}>
              {pages.map(({ path, label, icon: Icon, scope }) => (
                <CommandItem
                  value={path}
                  keywords={[t(label)]}
                  key={path}
                  onSelect={() => {
                    setOpen(false)
                    void navigate({
                      to: path,
                      params:
                        scope === 'project' && project
                          ? { projectId: project.id }
                          : {},
                    })
                  }}
                >
                  <Icon aria-hidden="true" />
                  {t(label)}
                </CommandItem>
              ))}
            </CommandGroup>
            {canExpandRail && (
              <CommandGroup heading={t('workbench')}>
                <CommandItem
                  value="toggle-sidebar"
                  keywords={[t('toggleSidebar')]}
                  onSelect={() => {
                    toggleRail()
                    setOpen(false)
                  }}
                >
                  <PanelLeft aria-hidden="true" />
                  {t('toggleSidebar')}
                </CommandItem>
              </CommandGroup>
            )}
          </CommandList>
        </Command>
      </DialogContent>
    </Dialog>
  )
}
