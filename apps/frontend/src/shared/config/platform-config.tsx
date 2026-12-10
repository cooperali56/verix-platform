import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'

import { apiClient } from '@/shared/api'

export type PlatformTheme = 'dark' | 'light' | 'system'
export type PlatformDensity = 'auto' | 'compact' | 'standard' | 'comfortable'
export type ResolvedDensity = Exclude<PlatformDensity, 'auto'>
export type SupportedLocale = 'zh-CN'

type PublicDefaultsResponse = {
  version: number
  platform_name: string
  default_theme: PlatformTheme
  default_locale: string
  default_density: PlatformDensity
}

type ConfigState = {
  version: number
  platformName: string
  defaultTheme: PlatformTheme
  requestedLocale: string
  locale: SupportedLocale
  requestedDensity: PlatformDensity
  density: ResolvedDensity
  status: 'idle' | 'loading' | 'ready' | 'error'
  error?: string
}

export type PlatformConfigValue = ConfigState & {
  reload: () => void
}

const CACHE_KEY = 'verix-platform-defaults:v1'
const SUPPORTED_LOCALES: ReadonlySet<string> = new Set<SupportedLocale>([
  'zh-CN',
])
const THEMES: ReadonlySet<string> = new Set<PlatformTheme>([
  'dark',
  'light',
  'system',
])
const DENSITIES: ReadonlySet<string> = new Set<PlatformDensity>([
  'auto',
  'compact',
  'standard',
  'comfortable',
])

const FALLBACK: ConfigState = {
  version: 0,
  platformName: 'VERIX',
  defaultTheme: 'light',
  requestedLocale: 'zh-CN',
  locale: 'zh-CN',
  requestedDensity: 'auto',
  density: 'standard',
  status: 'idle',
}

const ConfigContext = createContext<PlatformConfigValue>({
  ...FALLBACK,
  reload: () => undefined,
})

function normalizeName(value: unknown): string {
  if (typeof value !== 'string') return FALLBACK.platformName
  const name = value
    .replace(/[\p{Cc}\p{Cf}]/gu, '')
    .trim()
    .slice(0, 48)
  return name || FALLBACK.platformName
}

function normalizeTheme(value: unknown): PlatformTheme {
  return typeof value === 'string' && THEMES.has(value)
    ? (value as PlatformTheme)
    : FALLBACK.defaultTheme
}

function normalizeDensity(value: unknown): PlatformDensity {
  return typeof value === 'string' && DENSITIES.has(value)
    ? (value as PlatformDensity)
    : FALLBACK.requestedDensity
}

function resolveDensity(value: PlatformDensity): ResolvedDensity {
  return value === 'auto' ? 'standard' : value
}

function parseConfig(value: unknown): ConfigState {
  if (!value || typeof value !== 'object')
    return { ...FALLBACK, status: 'ready' }
  const input = value as Partial<PublicDefaultsResponse>
  if (!Number.isInteger(input.version) || (input.version ?? 0) < 0) {
    return { ...FALLBACK, status: 'ready' }
  }
  const requestedLocale =
    typeof input.default_locale === 'string' ? input.default_locale : 'zh-CN'
  const locale: SupportedLocale = SUPPORTED_LOCALES.has(requestedLocale)
    ? (requestedLocale as SupportedLocale)
    : 'zh-CN'
  const requestedDensity = normalizeDensity(input.default_density)
  return {
    version: input.version ?? 0,
    platformName: normalizeName(input.platform_name),
    defaultTheme: normalizeTheme(input.default_theme),
    requestedLocale,
    locale,
    requestedDensity,
    density: resolveDensity(requestedDensity),
    status: 'ready',
  }
}

function readCachedConfig(): ConfigState {
  try {
    const raw = window.localStorage.getItem(CACHE_KEY)
    if (!raw) return { ...FALLBACK }
    return parseConfig(JSON.parse(raw))
  } catch {
    return { ...FALLBACK, status: 'ready' }
  }
}

function writeCachedConfig(config: ConfigState) {
  try {
    window.localStorage.setItem(
      CACHE_KEY,
      JSON.stringify({
        version: config.version,
        platform_name: config.platformName,
        default_theme: config.defaultTheme,
        default_locale: config.requestedLocale,
        default_density: config.requestedDensity,
      }),
    )
  } catch {
    // Public defaults are optional; a private browser may reject storage.
  }
}

export function PlatformConfigProvider({ children }: { children: ReactNode }) {
  const [config, setConfig] = useState<ConfigState>(readCachedConfig)
  const [reloadToken, setReloadToken] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    apiClient
      .request<PublicDefaultsResponse>('/system/defaults', {
        auth: false,
        signal: controller.signal,
      })
      .then((value) => {
        if (controller.signal.aborted) return
        const next = parseConfig(value)
        setConfig(next)
        writeCachedConfig(next)
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return
        setConfig((current) => ({
          ...current,
          status: 'error',
          error: error instanceof Error ? error.message : '配置读取失败',
        }))
      })
    return () => controller.abort()
  }, [reloadToken])

  useLayoutEffect(() => {
    document.documentElement.dataset.density = config.density
    document.documentElement.lang = config.locale
  }, [config.density, config.locale])

  const reload = useCallback(() => {
    setConfig((current) => ({
      ...current,
      status: 'loading',
      error: undefined,
    }))
    setReloadToken((current) => current + 1)
  }, [])

  const value = useMemo<PlatformConfigValue>(
    () => ({ ...config, reload }),
    [config, reload],
  )

  return (
    <ConfigContext.Provider value={value}>{children}</ConfigContext.Provider>
  )
}

export function usePlatformConfig(): PlatformConfigValue {
  return useContext(ConfigContext)
}
