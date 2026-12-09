import { useEffect } from 'react'

import { usePlatformConfig } from '@/shared/config/platform-config'

export function useDocumentTitle(title: string) {
  const { platformName } = usePlatformConfig()
  const resolved = title.endsWith('VERIX')
    ? `${title.slice(0, -'VERIX'.length)}${platformName}`
    : title

  useEffect(() => {
    const previous = document.title
    document.title = resolved
    return () => {
      document.title = previous
    }
  }, [resolved])
}
