import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { Group, Panel, Separator } from 'react-resizable-panels'

import { cn } from '@/lib/utils'

type WorkspacePane = {
  id: string
  label: string
  content: ReactNode
  size?: number
}

/** Resize related views side by side and stack them when space is limited. */
export function WorkspacePanels({
  panes,
  label,
  resizeLabel,
  className,
}: {
  panes: WorkspacePane[]
  label: string
  resizeLabel: string
  className?: string
}) {
  const host = useRef<HTMLDivElement>(null)
  const [horizontal, setHorizontal] = useState(false)
  const id = useId()

  useEffect(() => {
    const element = host.current
    if (!element) return
    const observer = new ResizeObserver(([entry]) => {
      if (entry)
        setHorizontal(entry.contentRect.width >= (panes.length > 2 ? 620 : 470))
    })
    observer.observe(element)
    return () => observer.disconnect()
  }, [panes.length])

  return (
    <div
      ref={host}
      className={cn('min-w-0 rounded-lg border bg-card', className)}
    >
      <Group
        key={horizontal ? 'horizontal' : 'vertical'}
        className="h-full min-h-0"
        orientation={horizontal ? 'horizontal' : 'vertical'}
        role="group"
        aria-label={label}
      >
        {panes.flatMap((pane, index) => [
          ...(index
            ? [
                <Separator
                  key={`separator-${pane.id}`}
                  aria-label={`${resizeLabel} · ${pane.label}`}
                  className="relative z-10 bg-border outline-none hover:bg-primary focus-visible:bg-primary data-[separator=active]:bg-primary aria-[orientation=horizontal]:h-1 aria-[orientation=vertical]:w-1"
                />,
              ]
            : []),
          <Panel
            key={pane.id}
            id={pane.id}
            defaultSize={pane.size ? `${pane.size}%` : undefined}
            minSize={horizontal ? '8rem' : '6rem'}
          >
            <section
              aria-labelledby={`${id}-${pane.id}`}
              className="flex h-full min-h-0 flex-col overflow-hidden"
            >
              <h3
                id={`${id}-${pane.id}`}
                className="shrink-0 truncate border-b bg-muted/40 px-3 py-2 text-xs font-medium text-muted-foreground"
              >
                {pane.label}
              </h3>
              <div className="min-h-0 flex-1 overflow-auto p-3">
                {pane.content}
              </div>
            </section>
          </Panel>,
        ])}
      </Group>
    </div>
  )
}
