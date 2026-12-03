import type { ReactNode } from 'react'

import { WorkspaceGallery, type WorkspaceExample } from './workspace-gallery'

const layouts = [
  'standard',
  'dashboard',
  'master',
  'developer',
  'documentation',
  'canvas',
  'shell',
  'conversation',
  'board',
  'settings',
  'monitor',
  'split',
] as const satisfies readonly WorkspaceExample[]

export function LayoutPreview({
  renderCode,
  example,
}: {
  renderCode: (code: string) => ReactNode
  example?: string
}) {
  return (
    <WorkspaceGallery
      examples={layouts}
      initial="standard"
      galleryByDefault
      example={example}
      renderCode={renderCode}
    />
  )
}
