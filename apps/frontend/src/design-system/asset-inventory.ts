// The read-only inventory is documented and validated outside src.
// eslint-disable-next-line boundaries/no-unknown-dependencies, boundaries/dependencies
import manifest from '../../../../docs/progress/p06-fe-01/frontend-asset-manifest.json'

export const assetManifest = manifest
export const assetCount = [
  manifest.designTokens,
  manifest.components,
  manifest.visualizations,
  manifest.layouts,
  manifest.motions,
  manifest.interactionPatterns,
  manifest.pages,
  manifest.guidelines,
].reduce((sum, entries) => sum + entries.length, 0)
