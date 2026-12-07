import type { ReactNode } from 'react'

import { WorkspaceGallery, type WorkspaceExample } from './workspace-gallery'

export const templateExamples = [
  'platform',
  'shell',
  'dashboard',
  'standard',
  'master',
  'conversation',
  'settings',
  'canvas',
  'board',
  'monitor',
  'split',
] as const satisfies readonly WorkspaceExample[]

export function TemplateGallery({
  renderCode,
  example,
}: {
  renderCode: (code: string) => ReactNode
  example?: string
}) {
  return (
    <WorkspaceGallery
      examples={templateExamples}
      initial="shell"
      galleryByDefault
      example={example}
      renderCode={renderCode}
    />
  )
}
