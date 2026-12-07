import { Link, useNavigate } from '@tanstack/react-router'
import { Check, Copy, Folder, Maximize, RotateCcw, Search } from 'lucide-react'
import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { Alert, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { ManagementCard, MetricCard } from '@/components/ui/management-display'
import { OrbitHomeLayout } from '@/design-system/orbit-home-layout'
import {
  ComponentDemo,
  ComponentPreviewCard,
  componentDemoCoverage,
} from './component-demos'
import { DesignShowcase } from './design-showcase'
import { LayoutPreview } from './layout-demos'
import { MotionPreview } from './motion-demos'
import { VisualizationGallery } from './visualization-gallery'
import { PatternGallery } from './pattern-gallery'
import { TemplateGallery } from './template-demos'
import { TaskDemo } from './task-demo'
import type { rules } from '@/i18n/frontend-assets/zh-CN.json'
import './orbit-assets.css'

import {
  assetCount,
  assetGroups,
  assetManifest,
  assetSections,
  type AssetRecord,
  type AssetSection,
} from './registry'

const orbitPalette = [
  'lime',
  'violet',
  'cyan',
  'orange',
  'pink',
  'titanium',
] as const

const componentLevels = Object.values(componentDemoCoverage)
const groupNames = assetSections.filter((section) => section !== 'overview')
const mockRows = [
  { id: 'U-001', name: 'Alex Chen', role: 'Admin' },
  { id: 'U-002', name: 'Mira Lee', role: 'Editor' },
  { id: 'U-003', name: 'Sam Wu', role: 'Viewer' },
  { id: 'U-004', name: 'Taylor Lin', role: 'Editor' },
]

function labelForStatus(
  status: string,
  t: ReturnType<typeof useTranslation<'frontendAssets'>>['t'],
) {
  if (status === 'implemented') return t('implemented')
  if (status === 'partial') return t('partial')
  return t('planned')
}

function AssetList({
  items,
  selected,
  onSelect,
}: {
  items: AssetRecord[]
  selected?: string
  onSelect?: (id: string) => void
}) {
  const { t } = useTranslation('frontendAssets')
  if (!items.length)
    return <p className="py-8 text-sm text-muted-foreground">{t('empty')}</p>
  return (
    <div className="grid min-w-0 divide-y" aria-label={t('results')}>
      {items.map((asset) => (
        <button
          key={asset.assetId}
          type="button"
          className={`min-w-0 border-s-2 border-s-transparent px-3 py-2 text-left transition-colors hover:bg-muted ${selected === asset.assetId ? 'border-s-primary bg-muted' : ''}`}
          onClick={() => onSelect?.(asset.assetId)}
          aria-pressed={selected === asset.assetId}
        >
          <span className="flex items-center justify-between gap-3">
            <span className="truncate text-sm font-medium">{asset.name}</span>
            <span className="shrink-0 text-xs text-muted-foreground">
              {labelForStatus(asset.status, t)}
            </span>
          </span>
          <span className="mt-1 block truncate font-mono text-[11px] text-muted-foreground">
            {asset.assetId}
          </span>
          <span className="mt-1 block truncate text-xs text-muted-foreground">
            {asset.sourcePath}
          </span>
        </button>
      ))}
    </div>
  )
}

function CodeSample({ code }: { code: string }) {
  const { t } = useTranslation('frontendAssets')
  const [copied, setCopied] = useState(false)
  const [copyFailed, setCopyFailed] = useState(false)
  async function copy() {
    try {
      await navigator.clipboard.writeText(code)
      setCopied(true)
      setCopyFailed(false)
    } catch {
      setCopied(false)
      setCopyFailed(true)
    }
  }
  return (
    <div className="min-w-0 overflow-hidden rounded-md border bg-muted/50">
      <div className="flex items-center justify-between border-b px-3 py-2">
        <span className="text-xs font-medium">{t('code')}</span>
        <Button
          type="button"
          variant="ghost"
          size="xs"
          onClick={() => void copy()}
        >
          {copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
          {t(copyFailed ? 'copyFailed' : copied ? 'copied' : 'copy')}
        </Button>
      </div>
      <pre className="overflow-x-auto p-3 text-xs">
        <code>{code}</code>
      </pre>
    </div>
  )
}

function SectionHead({
  title,
  description,
}: {
  title: string
  description?: string
}) {
  return (
    <div className="mb-5 min-w-0">
      <h2 className="text-xl font-semibold tracking-tight">{title}</h2>
      {description && (
        <p className="mt-1 text-sm text-muted-foreground">{description}</p>
      )}
    </div>
  )
}

function Overview({
  query,
  select,
}: {
  query: string
  select: (section: AssetSection, assetId?: string) => void
}) {
  const { t } = useTranslation('frontendAssets')
  const matches = groupNames.flatMap((section) =>
    assetGroups[section]
      .filter((asset) =>
        `${asset.name} ${asset.assetId} ${asset.sourcePath} ${asset.description ?? ''} ${asset.usage ?? ''}`
          .toLowerCase()
          .includes(query.toLowerCase()),
      )
      .map((asset) => ({ ...asset, section })),
  )
  return (
    <>
      {!query.trim() && (
        <div className="grid gap-3 md:grid-cols-3">
          {[
            'component.shared.button',
            'component.shared.alert',
            'component.shared.tabs',
          ].map((assetId) => {
            const asset = assetGroups.components.find(
              (entry) => entry.assetId === assetId,
            )
            return (
              asset && (
                <article
                  key={assetId}
                  className="orbit-studio-card min-w-0 overflow-hidden border bg-card"
                >
                  <div
                    inert
                    className="orbit-studio-canvas flex min-h-24 items-center justify-center p-4"
                  >
                    <ComponentPreviewCard assetId={assetId} />
                  </div>
                  <Button
                    variant="ghost"
                    className="w-full justify-start rounded-none border-t"
                    onClick={() => select('components', assetId)}
                  >
                    {asset.name}
                  </Button>
                </article>
              )
            )
          })}
        </div>
      )}
      <dl className="mt-4 flex flex-wrap gap-x-6 gap-y-2 border-y py-3 text-sm">
        <div className="flex gap-2">
          <dt>{t('componentPreviews')}</dt>
          <dd>{componentLevels.length}</dd>
        </div>
        <div className="flex gap-2">
          <dt>{t('componentInteractive')}</dt>
          <dd>
            {componentLevels.filter((level) => level === 'interactive').length}
          </dd>
        </div>
        <div className="flex gap-2">
          <dt>{t('componentIndexOnly')}</dt>
          <dd>{assetGroups.components.length - componentLevels.length}</dd>
        </div>
      </dl>
      <div className="mt-6 grid gap-4 xl:grid-cols-[minmax(0,1fr)_20rem]">
        <section className="min-w-0">
          <SectionHead title={`${t('results')} · ${matches.length}`} />
          <div className="grid max-h-[32rem] gap-2 overflow-y-auto pr-1 md:grid-cols-2">
            {matches.map((asset) => (
              <button
                key={asset.assetId}
                type="button"
                onClick={() => select(asset.section, asset.assetId)}
                className="min-w-0 rounded-md border bg-card p-3 text-left hover:bg-muted"
              >
                <span className="block truncate text-sm font-medium">
                  {asset.name}
                </span>
                <span className="mt-1 block truncate font-mono text-xs text-muted-foreground">
                  {asset.assetId}
                </span>
                <span className="mt-1 block text-xs text-muted-foreground">
                  {t(`sections.${asset.section}`)}
                </span>
              </button>
            ))}
            {!matches.length && (
              <p className="text-sm text-muted-foreground">{t('empty')}</p>
            )}
          </div>
        </section>
        <aside className="orbit-studio-panel h-fit">
          <h3 className="font-medium">{t('stack')}</h3>
          <p className="mt-2 text-sm text-muted-foreground">
            {t('stackValue')}
          </p>
          <p className="mt-4 border-t pt-4 text-xs leading-5 text-muted-foreground">
            {t('registryNote')}
          </p>
          <p className="mt-3 font-mono text-xs text-muted-foreground">
            manifest v{assetManifest.schemaVersion}
          </p>
        </aside>
      </div>
    </>
  )
}

function PatternPreview() {
  const { t } = useTranslation('frontendAssets')
  const [filter, setFilter] = useState('')
  const [page, setPage] = useState(0)
  const [submitted, setSubmitted] = useState(false)
  const filtered = mockRows.filter((row) =>
    row.name.toLowerCase().includes(filter.toLowerCase()),
  )
  const visible = filtered.slice(page * 2, page * 2 + 2)
  return (
    <div className="grid gap-4">
      <p className="text-sm text-muted-foreground">{t('patternsIntro')}</p>
      <div className="flex flex-wrap items-end gap-3">
        <label className="grid gap-1 text-xs font-medium">
          {t('filter')}
          <input
            className="h-9 rounded-md border bg-background px-3 text-sm"
            value={filter}
            onChange={(event) => {
              setFilter(event.target.value)
              setPage(0)
            }}
          />
        </label>
        <Button type="button" size="sm" onClick={() => setSubmitted(true)}>
          {t('confirm')}
        </Button>
      </div>
      {submitted && (
        <Alert>
          <AlertTitle>{t('confirmed')}</AlertTitle>
        </Alert>
      )}
      <div className="overflow-x-auto rounded-md border bg-card">
        <table className="w-full min-w-96 text-left text-sm">
          <thead className="bg-muted text-xs text-muted-foreground">
            <tr>
              <th className="p-3">ID</th>
              <th className="p-3">{t('mockUsers')}</th>
              <th className="p-3">{t('role')}</th>
              <th className="p-3">{t('status')}</th>
            </tr>
          </thead>
          <tbody>
            {visible.map((row) => (
              <tr key={row.id} className="border-t">
                <td className="p-3 font-mono text-xs">{row.id}</td>
                <td className="p-3">{row.name}</td>
                <td className="p-3">{row.role}</td>
                <td className="p-3">{t('mockStatus')}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {!visible.length && (
          <p className="p-4 text-sm text-muted-foreground">{t('empty')}</p>
        )}
      </div>
      <div className="flex items-center gap-2">
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={page === 0}
          onClick={() => setPage((value) => value - 1)}
        >
          {t('previous')}
        </Button>
        <span className="text-xs tabular-nums">
          {page + 1} / {Math.max(1, Math.ceil(filtered.length / 2))}
        </span>
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={(page + 1) * 2 >= filtered.length}
          onClick={() => setPage((value) => value + 1)}
        >
          {t('next')}
        </Button>
      </div>
      <CodeSample code="const filtered = rows.filter((row) => row.name.includes(query))\nconst visible = filtered.slice(page * pageSize, (page + 1) * pageSize)" />
    </div>
  )
}

function OrbitHomePreview() {
  const { t } = useTranslation(['workbench', 'frontendAssets'])
  return (
    <div className="@container/main min-w-0 rounded-lg border bg-background">
      <OrbitHomeLayout
        heading={<h2 className="section-title">{t('overview')}</h2>}
        hero={
          <section className="orbit-hero orbit-surface">
            <div className="orbit-hero-copy">
              <h2>
                {t('homeHeadline')}
                <span>{t('homeAccent')}</span>
              </h2>
              <p className="orbit-hero-description">{t('homeDescription')}</p>
            </div>
          </section>
        }
        recent={
          <section className="orbit-home-recent">
            <h2 className="section-title">{t('continueWork')}</h2>
            <p className="text-sm text-muted-foreground">
              {t('noRecentVisits')}
            </p>
          </section>
        }
        metrics={
          <MetricCard label={t('visibleProjects')} value="—" icon={Folder} />
        }
        workspace={<ManagementCard>{t('workspace')}</ManagementCard>}
        status={<ManagementCard>{t('frontendAssets:demo')}</ManagementCard>}
      />
    </div>
  )
}

function PagePreview({ asset }: { asset?: AssetRecord }) {
  const { t } = useTranslation('frontendAssets')
  if (!asset) return null
  return (
    <div className="grid gap-4">
      <p className="text-sm text-muted-foreground">{t('pageIntro')}</p>
      <div className="rounded-md border bg-card p-4">
        <h3 className="font-semibold">{asset.name}</h3>
        <p className="mt-1 font-mono text-xs text-muted-foreground">
          {asset.route}
        </p>
        <p className="my-4 text-sm text-muted-foreground">
          {asset.composition}
        </p>
        {asset.assetId === 'page.workbench' ? (
          <OrbitHomePreview />
        ) : asset.assetId === 'page.users' ? (
          <PatternPreview />
        ) : asset.assetId === 'page.login' ? (
          <div className="mx-auto grid max-w-sm gap-3 rounded-md border bg-background p-4">
            <strong>VERIX</strong>
            <label className="grid gap-1 text-sm">
              {t('demoAccount')}
              <input
                className="rounded-md border bg-card px-3 py-2"
                defaultValue="preview-user"
                autoComplete="off"
              />
            </label>
            <label className="grid gap-1 text-sm">
              {t('demoPassword')}
              <input
                type="password"
                className="rounded-md border bg-card px-3 py-2"
                autoComplete="off"
              />
            </label>
            <p className="text-xs text-muted-foreground">{t('demo')}</p>
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">{t('noPreview')}</p>
        )}
      </div>
      {asset.route && !asset.route.includes('$') && (
        <Button asChild size="sm" variant="outline">
          <a href={asset.route}>{t('openPage')}</a>
        </Button>
      )}
    </div>
  )
}

export function FrontendAssetsPage({
  section,
  assetId,
}: {
  section: AssetSection
  assetId?: string
}) {
  const { t } = useTranslation('frontendAssets')
  const navigate = useNavigate()
  const [query, setQuery] = useState('')
  const [view, setView] = useState<'gallery' | 'list'>('gallery')
  const [coverage, setCoverage] = useState<'visual' | 'all' | 'interactive'>(
    'visual',
  )
  const detail = useRef<HTMLDivElement>(null)
  const [revision, setRevision] = useState(0)
  const [compact, setCompact] = useState(false)
  const [fullscreenError, setFullscreenError] = useState(false)
  const items = section === 'overview' ? [] : assetGroups[section]
  const queryKey = query.trim().toLowerCase()
  const filtered = items.filter((asset) =>
    `${asset.name} ${asset.assetId} ${asset.sourcePath} ${asset.description ?? ''} ${asset.usage ?? ''}`
      .toLowerCase()
      .includes(queryKey),
  )
  const selected =
    filtered.find((asset) => asset.assetId === assetId) ??
    (section === 'components' && !assetId ? undefined : filtered[0])
  const galleryItems = filtered.filter((asset) => {
    const level = componentDemoCoverage[asset.assetId]
    return (
      coverage === 'all' ||
      (coverage === 'interactive' ? level === 'interactive' : Boolean(level))
    )
  })
  function select(next: AssetSection, nextAsset?: string) {
    setQuery('')
    if (next === 'components' && !nextAsset) setCoverage('visual')
    void navigate({
      to: '/frontend-assets',
      search: { section: next, asset: nextAsset },
    })
  }
  async function toggleFullscreen() {
    try {
      if (!detail.current) return
      if (document.fullscreenElement === detail.current)
        await document.exitFullscreen()
      else await detail.current.requestFullscreen()
      setFullscreenError(false)
    } catch {
      setFullscreenError(true)
    }
  }
  return (
    <div
      className="page page-layout-workspace orbit-assets-studio"
      data-testid="frontend-assets-page"
    >
      <header className="orbit-studio-header">
        <div>
          <h1 className="page-title">
            {t('title')}
            <span aria-hidden="true">.</span>
          </h1>
          <p className="page-description">{t('subtitle')}</p>
        </div>
        <span className="orbit-studio-count">
          {assetCount} · {t('assetCount')}
        </span>
      </header>
      <div className="configuration-layout">
        <nav
          aria-label={t('title')}
          className="orbit-studio-tabs flex-wrap self-start sm:flex-col"
        >
          {assetSections.map((item) => (
            <Button
              key={item}
              type="button"
              size="sm"
              className="justify-start"
              variant={section === item ? 'secondary' : 'ghost'}
              aria-current={section === item ? 'page' : undefined}
              onClick={() => select(item)}
            >
              {t(`sections.${item}`)}
            </Button>
          ))}
        </nav>
        <div className="min-w-0">
          <div className="orbit-studio-search relative">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute left-3 top-2.5 size-4 text-muted-foreground"
            />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={t('search')}
              aria-label={t('search')}
              className="h-9 w-full rounded-md border bg-background pl-9 pr-3 text-sm"
            />
          </div>
          {section === 'overview' ? (
            <Overview query={query} select={select} />
          ) : section === 'components' && !assetId ? (
            <section
              className="@container min-w-0"
              aria-label={t('sections.components')}
            >
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b pb-3">
                <h2 className="text-lg font-semibold">
                  {t('sections.components')}
                </h2>
                <div className="flex flex-wrap items-center gap-2">
                  <Button asChild variant="ghost" size="sm">
                    <Link to="/components">{t('basicExamples')}</Link>
                  </Button>
                  <label className="flex items-center gap-2 text-sm">
                    {t('coverage')}
                    <select
                      value={coverage}
                      onChange={(event) => {
                        const value = event.target.value
                        setCoverage(
                          value === 'all' || value === 'interactive'
                            ? value
                            : 'visual',
                        )
                      }}
                      className="h-8 rounded-md border bg-card px-2 text-foreground"
                    >
                      <option value="visual">{t('componentPreviews')}</option>
                      <option value="interactive">
                        {t('componentInteractive')}
                      </option>
                      <option value="all">{t('all')}</option>
                    </select>
                  </label>
                  <Button
                    size="sm"
                    variant="ghost"
                    aria-pressed={view === 'gallery'}
                    onClick={() => setView('gallery')}
                  >
                    {t('galleryView')}
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    aria-pressed={view === 'list'}
                    onClick={() => setView('list')}
                  >
                    {t('listView')}
                  </Button>
                </div>
              </div>
              {galleryItems.length === 0 || view === 'list' ? (
                <AssetList
                  items={galleryItems}
                  onSelect={(id) => select('components', id)}
                />
              ) : (
                <div className="grid gap-3 @min-[34rem]:grid-cols-2 @min-[55rem]:grid-cols-3 @min-[80rem]:grid-cols-4">
                  {galleryItems.map((asset) => (
                    <article
                      key={asset.assetId}
                      className="orbit-studio-card min-w-0 overflow-hidden border bg-card"
                    >
                      <div
                        inert
                        className="orbit-studio-canvas flex min-h-28 min-w-0 items-center justify-center p-4"
                      >
                        <ComponentPreviewCard assetId={asset.assetId} />
                      </div>
                      <Button
                        variant="ghost"
                        className="h-auto w-full justify-start rounded-none border-t px-3 py-2 text-left"
                        onClick={() => select('components', asset.assetId)}
                      >
                        <span className="min-w-0">
                          <span className="block truncate">{asset.name}</span>
                          <span className="block truncate font-mono text-xs text-muted-foreground">
                            {asset.assetId}
                          </span>
                        </span>
                      </Button>
                    </article>
                  ))}
                </div>
              )}
            </section>
          ) : (
            <div
              data-asset-section={section}
              className={`orbit-studio-workspace grid min-w-0 gap-6 ${['layouts', 'pages', 'visualization', 'patterns', 'design'].includes(section) ? '' : 'xl:grid-cols-[minmax(0,1fr)_minmax(15rem,19rem)]'}`}
            >
              <section className="orbit-studio-panel min-w-0">
                <SectionHead title={t(`sections.${section}`)} />
                {section === 'design' && (
                  <>
                    <h3 className="mb-3 text-sm font-semibold">
                      {t('orbitPaletteTitle')}
                    </h3>
                    <ul className="orbit-studio-swatches">
                      {orbitPalette.map((tone) => (
                        <li key={tone}>
                          <span data-tone={tone} aria-hidden="true" />
                          <strong>{t(`orbitPalette.${tone}`)}</strong>
                          <code>--orbit-{tone}</code>
                        </li>
                      ))}
                    </ul>
                    <DesignShowcase />
                  </>
                )}
                {section === 'visualization' && (
                  <VisualizationGallery key={assetId} assetId={assetId} />
                )}
                {section === 'components' && (
                  <div className="grid gap-4">
                    <Button
                      variant="ghost"
                      size="sm"
                      className="justify-self-start"
                      onClick={() => select('components')}
                    >
                      {t('backToGallery')}
                    </Button>
                    {selected && (
                      <>
                        <div className="flex flex-wrap items-center gap-2">
                          <Button
                            size="sm"
                            variant="outline"
                            aria-pressed={compact}
                            onClick={() => setCompact(!compact)}
                          >
                            {t('narrowPreview')}
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => setRevision(revision + 1)}
                          >
                            <RotateCcw aria-hidden="true" />
                            {t('resetPreview')}
                          </Button>
                        </div>
                        <div
                          ref={detail}
                          className={`grid w-full min-w-0 gap-4 orbit-studio-canvas orbit-studio-panel fullscreen:h-full fullscreen:max-w-none fullscreen:overflow-auto fullscreen:p-6 ${compact ? 'max-w-[24rem]' : ''}`}
                        >
                          <Button
                            size="sm"
                            variant="outline"
                            className="justify-self-start"
                            onClick={() => void toggleFullscreen()}
                          >
                            <Maximize aria-hidden="true" />
                            {t('fullCanvas')}
                          </Button>
                          {fullscreenError && (
                            <p role="status">{t('fullscreenError')}</p>
                          )}
                          <ComponentDemo
                            key={`${selected.assetId}:${revision}`}
                            asset={selected}
                            renderCode={(code) => <CodeSample code={code} />}
                          />
                        </div>
                      </>
                    )}
                  </div>
                )}
                {section === 'layouts' && (
                  <LayoutPreview
                    key={assetId}
                    example={assetId?.replace('layout.preview.', '')}
                    renderCode={(code) => <CodeSample code={code} />}
                  />
                )}
                {section === 'motion' && selected && (
                  <MotionPreview
                    key={selected.assetId}
                    assetId={selected.assetId}
                    renderCode={(code) => <CodeSample code={code} />}
                  />
                )}
                {section === 'patterns' && (
                  <div className="grid gap-6">
                    <PatternGallery />
                    <PatternPreview />
                    <TaskDemo />
                  </div>
                )}
                {section === 'pages' && (
                  <div className="grid gap-6">
                    <TemplateGallery
                      key={assetId}
                      example={assetId?.replace('page.template.', '')}
                      renderCode={(code) => <CodeSample code={code} />}
                    />
                    {assetId && !assetId.startsWith('page.template.') && (
                      <PagePreview asset={selected} />
                    )}
                  </div>
                )}
                {section === 'guidelines' && selected && (
                  <article className="max-w-3xl space-y-4 border-t py-5 text-sm leading-7">
                    <h3 className="text-base font-semibold">{selected.name}</h3>
                    {t(
                      `rules.${selected.assetId.replace('guideline.', '') as keyof typeof rules}`,
                      { returnObjects: true },
                    ).map((paragraph) => (
                      <p key={paragraph}>{paragraph}</p>
                    ))}
                  </article>
                )}
                {selected && (
                  <div className="orbit-studio-panel mt-6 text-sm">
                    <h3 className="font-medium">{selected?.name}</h3>
                    <p className="mt-2 text-muted-foreground">
                      {selected?.description ??
                        selected?.usage ??
                        selected?.composition ??
                        t('noPreview')}
                    </p>
                    <p className="mt-3 break-all font-mono text-xs text-muted-foreground">
                      {selected?.sourcePath}
                    </p>
                    {selected?.api && (
                      <p className="mt-2 font-mono text-xs text-muted-foreground">
                        API: {selected.api}
                      </p>
                    )}
                  </div>
                )}
              </section>
              {section !== 'visualization' && (
                <aside className="orbit-studio-panel min-w-0">
                  <div className="mb-3 flex items-baseline justify-between">
                    <h3 className="text-sm font-semibold">{t('all')}</h3>
                    <span className="text-xs tabular-nums text-muted-foreground">
                      {filtered.length} / {items.length}
                    </span>
                  </div>
                  <div className="max-h-[65vh] overflow-y-auto pr-1">
                    <AssetList
                      items={filtered}
                      selected={selected?.assetId}
                      onSelect={(id) => select(section, id)}
                    />
                  </div>
                </aside>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
