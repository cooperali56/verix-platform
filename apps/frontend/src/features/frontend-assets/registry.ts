import { assetManifest as manifest } from '@/design-system/asset-inventory'
export { assetCount } from '@/design-system/asset-inventory'

export const assetManifest = manifest

export type AssetSection =
  | 'overview'
  | 'design'
  | 'components'
  | 'layouts'
  | 'visualization'
  | 'motion'
  | 'patterns'
  | 'pages'
  | 'guidelines'

export const assetSections: readonly AssetSection[] = [
  'overview',
  'design',
  'components',
  'layouts',
  'visualization',
  'motion',
  'patterns',
  'pages',
  'guidelines',
]

export type AssetRecord = {
  assetId: string
  name: string
  sourcePath: string
  status: string
  category?: string
  description?: string
  usage?: string
  api?: string
  route?: string
  composition?: string
}

export const assetGroups: Record<
  Exclude<AssetSection, 'overview'>,
  AssetRecord[]
> = {
  design: manifest.designTokens,
  components: manifest.components,
  visualization: manifest.visualizations,
  layouts: manifest.layouts,
  motion: manifest.motions,
  patterns: manifest.interactionPatterns,
  pages: manifest.pages,
  guidelines: manifest.guidelines,
}
