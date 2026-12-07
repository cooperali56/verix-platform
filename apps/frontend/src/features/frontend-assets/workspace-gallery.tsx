import {
  useId,
  useRef,
  useState,
  type ComponentType,
  type ReactNode,
} from 'react'
import { Maximize2, RotateCcw } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import { PlatformManagementPreview } from './platform-management-preview'
import { Button } from '@/components/ui/button'
import {
  ApplicationExample,
  ConfigDiff,
  ConfigWorkspace,
  ConversationWorkspace,
  DocsWorkspace,
  ExecutionConsole,
  FlowCanvas,
  RunBoard,
  RunExplorer,
  RunOverview,
  RunWorkspace,
} from './workspace-scenes'

export const scenes = {
  platform: {
    Demo: PlatformManagementPreview,
    preview: '<PlatformManagementPreview />',
  },
  shell: { Demo: ApplicationExample, preview: '<ApplicationExample />' },
  dashboard: { Demo: RunOverview, preview: '<RunOverview />' },
  developer: {
    Demo: () => <RunWorkspace showInspector />,
    preview: '<RunWorkspace showInspector />',
  },
  master: { Demo: RunWorkspace, preview: '<RunWorkspace />' },
  canvas: { Demo: FlowCanvas, preview: '<FlowCanvas />' },
  conversation: {
    Demo: ConversationWorkspace,
    preview: '<ConversationWorkspace />',
  },
  standard: { Demo: RunExplorer, preview: '<RunExplorer />' },
  board: { Demo: RunBoard, preview: '<RunBoard />' },
  documentation: { Demo: DocsWorkspace, preview: '<DocsWorkspace />' },
  settings: { Demo: ConfigWorkspace, preview: '<ConfigWorkspace />' },
  monitor: { Demo: ExecutionConsole, preview: '<ExecutionConsole />' },
  split: { Demo: ConfigDiff, preview: '<ConfigDiff />' },
} satisfies Record<string, { Demo: ComponentType; preview: string }>

export type WorkspaceExample = keyof typeof scenes
type RenderCode = (code: string) => ReactNode

export function WorkspaceGallery({
  examples,
  initial,
  renderCode,
  galleryByDefault = false,
  example,
}: {
  examples: readonly WorkspaceExample[]
  initial: WorkspaceExample
  renderCode: RenderCode
  galleryByDefault?: boolean
  example?: string
}) {
  const { t } = useTranslation('assetWorkspaces')
  const { t: portal } = useTranslation('frontendAssets')
  const initialScene = examples.find((name) => name === example)
  const [active, setActive] = useState(initialScene ?? initial)
  const [gallery, setGallery] = useState(galleryByDefault && !initialScene)
  const [narrow, setNarrow] = useState(false)
  const [revision, setRevision] = useState(0)
  const [fullscreenError, setFullscreenError] = useState(false)
  const host = useRef<HTMLDivElement>(null)
  const toolbarId = useId()
  const { Demo, preview } = scenes[active]
  async function toggleFullscreen() {
    try {
      if (document.fullscreenElement === host.current)
        await document.exitFullscreen()
      else if (host.current?.requestFullscreen)
        await host.current.requestFullscreen()
      else throw new Error('Fullscreen unavailable')
      setFullscreenError(false)
    } catch {
      setFullscreenError(true)
    }
  }

  return (
    <div className="grid min-w-0 gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          className="flex gap-1 rounded-md border bg-muted/40 p-1"
          role="group"
          aria-label={t('viewMode')}
        >
          <Button
            type="button"
            size="sm"
            variant={gallery ? 'secondary' : 'ghost'}
            aria-pressed={gallery}
            onClick={() => setGallery(true)}
          >
            {t('gallery')}
          </Button>
          <Button
            type="button"
            size="sm"
            variant={!gallery ? 'secondary' : 'ghost'}
            aria-pressed={!gallery}
            onClick={() => setGallery(false)}
          >
            {t('playground')}
          </Button>
        </div>
        {!gallery && (
          <label
            htmlFor={toolbarId}
            className="flex items-center gap-2 text-sm"
          >
            <input
              id={toolbarId}
              type="checkbox"
              checked={narrow}
              onChange={(event) => setNarrow(event.target.checked)}
            />
            {portal('narrowPreview')}
          </label>
        )}
      </div>
      {gallery ? (
        <div className="@container grid min-w-0 gap-4">
          <div className="grid min-w-0 gap-4 @min-[54rem]:grid-cols-2">
            {examples.map((name) => {
              const Preview = scenes[name].Demo
              return (
                <section
                  aria-label={t(`scene.${name}`)}
                  key={name}
                  className="min-w-0 overflow-hidden rounded-lg border bg-card"
                >
                  <header className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3">
                    <h3 className="font-medium">{t(`scene.${name}`)}</h3>
                    <Button
                      size="sm"
                      variant="outline"
                      type="button"
                      onClick={() => {
                        setActive(name)
                        setGallery(false)
                      }}
                    >
                      {t('openPreview')}
                    </Button>
                  </header>
                  <p className="px-4 pt-3 text-xs text-muted-foreground">
                    {t(`intro.${name}`)}
                  </p>
                  <div className="@container min-w-0 p-4">
                    <Preview />
                  </div>
                </section>
              )
            })}
          </div>
        </div>
      ) : (
        <>
          <div
            className="flex flex-wrap gap-2"
            role="group"
            aria-label={t('chooseScene')}
          >
            {examples.map((name) => (
              <Button
                key={name}
                type="button"
                size="sm"
                aria-pressed={active === name}
                variant={active === name ? 'secondary' : 'outline'}
                onClick={() => {
                  setActive(name)
                  setFullscreenError(false)
                }}
              >
                {t(`scene.${name}`)}
              </Button>
            ))}
          </div>
          <p className="text-sm text-muted-foreground">
            {t(`intro.${active}`)}
          </p>
          <div
            ref={host}
            className={`min-w-0 rounded-lg border bg-card fullscreen:max-w-none fullscreen:overflow-auto fullscreen:rounded-none ${narrow ? 'max-w-80' : ''}`}
          >
            <header className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-2">
              <h3 className="text-sm font-medium">{t(`scene.${active}`)}</h3>
              <div className="flex flex-wrap items-center gap-1">
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  title={t('reset')}
                  aria-label={t('reset')}
                  onClick={() => setRevision(revision + 1)}
                >
                  <RotateCcw aria-hidden="true" />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  title={portal('fullCanvas')}
                  aria-label={portal('fullCanvas')}
                  onClick={() => void toggleFullscreen()}
                >
                  <Maximize2 aria-hidden="true" />
                </Button>
              </div>
            </header>
            {fullscreenError && (
              <p role="status" className="p-3 text-sm">
                {portal('fullscreenError')}
              </p>
            )}
            <div
              className="@container min-w-0 p-4"
              key={`${active}-${revision}`}
            >
              <Demo />
            </div>
          </div>
          {renderCode(preview)}
        </>
      )}
    </div>
  )
}
