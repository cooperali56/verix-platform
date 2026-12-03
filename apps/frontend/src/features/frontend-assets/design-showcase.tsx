import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  CircleAlert,
  CircleCheck,
  Clock3,
  Play,
  TriangleAlert,
} from 'lucide-react'

import { Button } from '@/components/ui/button'
import { VerixMark } from '@/components/ui/verix-mark'
import type { ColorTheme } from '@/design-system/theme'

const palette = [
  'background',
  'sidebar',
  'card',
  'muted',
  'selected',
  'foreground',
  'muted-foreground',
  'border',
  'input',
  'brand',
  'primary',
  'primary-foreground',
  'ring',
  'success',
  'warning',
  'destructive',
  'info',
] as const

const geometry = [
  'radius',
  'layout-gap',
  'section-gap',
  'card-padding',
  'control-size',
  'nav-row',
  'shadow-overlay',
  'layer-overlay',
  'layer-skip-link',
  'motion-fast',
  'breakpoint-workspace-controls',
  'breakpoint-workspace-rail',
  'breakpoint-workspace-panel',
] as const

const statusExamples = [
  { label: 'runPassed', Icon: CircleCheck, color: 'text-success' },
  { label: 'runWarning', Icon: TriangleAlert, color: 'text-warning' },
  { label: 'runFailed', Icon: CircleAlert, color: 'text-destructive' },
  { label: 'runQueued', Icon: Clock3, color: 'text-info' },
] as const

export function DesignShowcase() {
  const { t } = useTranslation(['assetComponents', 'frontendAssets'])
  const [theme, setTheme] = useState<ColorTheme>('dark')
  const [values, setValues] = useState<Record<string, string>>({})
  const section = useRef<HTMLDivElement>(null)
  const focusTarget = useRef<HTMLInputElement>(null)

  useEffect(() => {
    const element = section.current
    if (!element) return
    function measure() {
      if (!element) return
      const style = getComputedStyle(element)
      const values = [...palette, ...geometry].map((token) => [
        token,
        style.getPropertyValue(`--${token}`).trim(),
      ])
      setValues(Object.fromEntries(values))
    }
    measure()
    const observer = new MutationObserver(measure)
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-density'],
    })
    window.addEventListener('resize', measure)
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', measure)
    }
  }, [theme])

  return (
    <div className="grid min-w-0 gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">{t('focusHelp')}</p>
        <div
          role="group"
          aria-label={t('previewTheme')}
          className="flex gap-1 rounded-md border bg-muted p-1"
        >
          {(['light', 'dark'] as const).map((mode) => (
            <Button
              key={mode}
              type="button"
              size="sm"
              variant={mode === theme ? 'default' : 'ghost'}
              aria-pressed={mode === theme}
              onClick={() => setTheme(mode)}
            >
              {t(mode === 'light' ? 'themeLight' : 'themeDark')}
            </Button>
          ))}
        </div>
      </div>

      <div
        ref={section}
        data-theme={theme}
        className="grid min-w-0 gap-6 rounded-lg border bg-background p-4 text-foreground sm:p-6"
      >
        <section className="grid gap-4">
          <div className="flex items-center gap-3">
            <VerixMark className="verix-mark" />
            <span className="font-mono text-sm font-medium tracking-widest">
              VERIX
            </span>
          </div>
          <div className="grid max-w-prose gap-2">
            <h3 className="text-2xl font-semibold tracking-tight sm:text-3xl">
              {t('visualDirection')}
            </h3>
            <p className="text-sm leading-relaxed text-muted-foreground">
              {t('visualDirectionDetail')}
            </p>
          </div>
          <ul
            aria-label={t('semanticExample')}
            className="flex flex-wrap gap-x-5 gap-y-2 border-y py-3"
          >
            {statusExamples.map(({ label, Icon, color }) => (
              <li key={label} className="flex items-center gap-2 text-sm">
                <Icon aria-hidden="true" className={`size-4 ${color}`} />
                {t(label)}
              </li>
            ))}
          </ul>
        </section>

        <section className="grid gap-3">
          <h3 className="text-sm font-semibold">{t('surfaceGuide')}</h3>
          <div className="rounded-md border bg-sidebar p-3">
            <p className="mb-2 text-xs text-muted-foreground">
              {t('surfaceCanvas')}
            </p>
            <div className="grid gap-3 rounded-md border bg-card p-3">
              <p className="text-xs font-medium">{t('surfacePanel')}</p>
              <div className="flex flex-wrap items-center gap-3">
                <span className="rounded-sm border bg-selected px-2 py-1 text-xs">
                  {t('surfaceSelection')}
                </span>
                <span className="rounded-sm border bg-popover px-2 py-1 text-xs shadow-lg">
                  {t('surfaceOverlay')}
                </span>
                <Button
                  type="button"
                  size="xs"
                  onClick={() => focusTarget.current?.focus()}
                >
                  <Play aria-hidden="true" /> {t('focusExample')}
                </Button>
                <input
                  ref={focusTarget}
                  aria-label={t('focusExample')}
                  className="min-w-0 rounded-md border bg-background px-2 py-1 text-xs"
                  readOnly
                  value="run-0248"
                />
              </div>
            </div>
          </div>
        </section>

        <section className="grid gap-3">
          <h3 className="text-sm font-semibold">
            {t('frontendAssets:colors')}
          </h3>
          <dl className="grid gap-x-4 gap-y-3 [grid-template-columns:repeat(auto-fit,minmax(min(100%,8rem),1fr))]">
            {palette.map((token) => (
              <div key={token} className="grid min-w-0 gap-1 border-b pb-2">
                <span
                  className="h-6 rounded-sm border"
                  style={{ background: `var(--${token})` }}
                  aria-hidden="true"
                />
                <dt className="break-words font-mono text-xs">--{token}</dt>
                <dd className="text-xs text-muted-foreground">
                  {values[token]}
                </dd>
              </div>
            ))}
          </dl>
        </section>

        <div className="grid gap-5 [grid-template-columns:repeat(auto-fit,minmax(min(100%,15rem),1fr))]">
          <section className="grid content-start gap-3">
            <h3 className="text-sm font-semibold">
              {t('frontendAssets:typography')}
            </h3>
            <p className="text-xl font-semibold tracking-tight">
              {t('semanticExample')}
            </p>
            <p className="text-sm text-muted-foreground">
              Inter Variable · Noto Sans SC Variable
            </p>
            <p className="break-words font-mono text-xs text-muted-foreground">
              JetBrains Mono Variable · 0123456789
            </p>
            <h3 className="mt-2 text-sm font-semibold">{t('iconGuide')}</h3>
            <p className="text-sm text-muted-foreground">
              {t('iconGuideDetail')}
            </p>
            <h3 className="mt-2 text-sm font-semibold">{t('tokenScale')}</h3>
            <dl className="grid gap-2 text-sm">
              <div>
                <dt className="font-medium">{t('baseTokens')}</dt>
                <dd className="text-muted-foreground">{t('layerBase')}</dd>
              </div>
              <div>
                <dt className="font-medium">{t('semanticTokens')}</dt>
                <dd className="text-muted-foreground">{t('layerSemantic')}</dd>
              </div>
              <div>
                <dt className="font-medium">{t('componentTokens')}</dt>
                <dd className="text-muted-foreground">{t('layerComponent')}</dd>
              </div>
            </dl>
          </section>
          <section className="grid content-start gap-3">
            <h3 className="text-sm font-semibold">{t('geometry')}</h3>
            <dl className="grid min-w-0 divide-y text-xs">
              {geometry.map((token) => (
                <div key={token} className="grid gap-1 py-2">
                  <dt className="break-words font-mono">--{token}</dt>
                  <dd className="break-words text-muted-foreground">
                    {values[token]}
                  </dd>
                </div>
              ))}
            </dl>
          </section>
        </div>
      </div>
    </div>
  )
}
