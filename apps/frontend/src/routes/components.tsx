import { createFileRoute } from '@tanstack/react-router'

import { ComponentGallery } from '@/features/gallery'

export const Route = createFileRoute('/components')({
  component: ComponentGallery,
})
