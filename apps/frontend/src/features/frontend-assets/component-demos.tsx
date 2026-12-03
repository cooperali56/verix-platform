import { useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Check, ChevronDown, Inbox, LoaderCircle } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Alert, AlertTitle, AlertDescription } from '@/components/ui/alert'
import {
  Command,
  CommandInput,
  CommandList,
  CommandEmpty,
  CommandItem,
} from '@/components/ui/command'
import { DataTable } from '@/components/ui/data-table'
import {
  Dialog,
  DialogTrigger,
  DialogContent,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  DialogClose,
} from '@/components/ui/dialog'
import { DiffEditor } from '@/components/ui/diff-editor'
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from '@/components/ui/dropdown-menu'
import {
  Empty,
  EmptyHeader,
  EmptyDescription,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty'
import { BusinessNumber, TechnicalID } from '@/components/ui/entity-id'
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/feedback'
import { LanguageMenu } from '@/components/ui/language-menu'
import { ThemeMenu } from '@/components/ui/theme-menu'
import { LocalizationPreview } from '@/components/ui/localization-preview'
import { FormField, Textarea, TextInput } from '@/components/ui/form-field'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs'
import { Toggle } from '@/components/ui/toggle'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { VerixMark } from '@/components/ui/verix-mark'
import type { AssetRecord } from './registry'

type DemoProps = { renderCode: (code: string) => ReactNode }
const variants = [
  'default',
  'secondary',
  'outline',
  'ghost',
  'destructive',
  'link',
] as const
const sizes = [
  'default',
  'xs',
  'sm',
  'lg',
  'icon',
  'icon-xs',
  'icon-sm',
  'icon-lg',
] as const

function ButtonDemo({ renderCode }: DemoProps) {
  const { t } = useTranslation('frontendAssets')
  const [variant, setVariant] = useState<(typeof variants)[number]>('default')
  const [size, setSize] = useState<(typeof sizes)[number]>('default')
  const [disabled, setDisabled] = useState(false)
  const [count, setCount] = useState(0)
  const [loading, setLoading] = useState(false)
  const { t: tDemo } = useTranslation('assetComponents')
  const iconOnly = size.startsWith('icon')
  const label = t('buttonLabel')
  const content = loading
    ? '<LoaderCircle className="animate-spin" aria-hidden="true" />'
    : iconOnly
      ? '<Check aria-hidden="true" />'
      : label
  const ariaLabel = iconOnly ? ` aria-label="${label}"` : ''
  const code = `<Button variant="${variant}" size="${size}"${ariaLabel}${disabled || loading ? ' disabled' : ''}${loading ? ' aria-busy="true"' : ''}>${content}</Button>`

  function reset() {
    setVariant('default')
    setSize('default')
    setDisabled(false)
    setLoading(false)
    setCount(0)
  }
  return (
    <div className="grid gap-4">
      <p className="text-sm text-muted-foreground">{t('sampleDescription')}</p>
      <div className="grid gap-3 rounded-md border bg-card p-4 sm:grid-cols-3">
        <label className="grid gap-1 text-xs font-medium">
          {t('variant')}
          <select
            className="h-9 rounded-md border bg-background px-2 text-sm"
            value={variant}
            onChange={(event) =>
              setVariant(event.target.value as typeof variant)
            }
          >
            {variants.map((item) => (
              <option key={item}>{item}</option>
            ))}
          </select>
        </label>
        <label className="grid gap-1 text-xs font-medium">
          {t('size')}
          <select
            className="h-9 rounded-md border bg-background px-2 text-sm"
            value={size}
            onChange={(event) => setSize(event.target.value as typeof size)}
          >
            {sizes.map((item) => (
              <option key={item}>{item}</option>
            ))}
          </select>
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={disabled}
            onChange={(event) => setDisabled(event.target.checked)}
          />
          {t('disabled')}
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={loading}
            onChange={(event) => setLoading(event.currentTarget.checked)}
          />
          {tDemo('buttonLoading')}
        </label>
        <Button
          variant="ghost"
          size="sm"
          className="justify-self-start sm:col-start-3"
          onClick={reset}
        >
          {tDemo('resetProps')}
        </Button>
      </div>
      <div className="flex min-h-28 flex-wrap items-center gap-4 rounded-md border bg-card p-5">
        <Button
          variant={variant}
          size={size}
          disabled={disabled || loading}
          aria-busy={loading || undefined}
          aria-label={iconOnly ? label : undefined}
          onClick={() => setCount((value) => value + 1)}
        >
          {loading && (
            <LoaderCircle
              className="animate-spin motion-reduce:animate-none"
              aria-hidden="true"
            />
          )}
          {iconOnly ? !loading && <Check aria-hidden="true" /> : label}
        </Button>
        <span className="text-xs text-muted-foreground">
          {t('clickCount', { count })}
        </span>
      </div>
      <section className="grid gap-2 rounded-md border bg-background p-4">
        <h4 className="text-sm font-medium">{tDemo('variantSpecimens')}</h4>
        <div className="flex flex-wrap gap-2">
          {variants.map((item) => (
            <Button
              key={item}
              size="sm"
              variant={item}
              aria-pressed={variant === item}
              onClick={() => setVariant(item)}
            >
              {item}
            </Button>
          ))}
        </div>
        <h4 className="mt-2 text-sm font-medium">{tDemo('sizeSpecimens')}</h4>
        <div className="flex flex-wrap items-center gap-2">
          {sizes.map((item) => (
            <Button
              key={item}
              size={item}
              variant="outline"
              aria-label={item}
              aria-pressed={size === item}
              onClick={() => setSize(item)}
            >
              {item.startsWith('icon') ? <Check aria-hidden="true" /> : item}
            </Button>
          ))}
        </div>
      </section>
      {renderCode(code)}
    </div>
  )
}

function AlertDemo({ renderCode }: DemoProps) {
  const { t } = useTranslation('frontendAssets')
  const [critical, setCritical] = useState(false)
  const variant = critical ? 'destructive' : 'default'
  return (
    <div className="grid gap-4">
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={critical}
          onChange={(event) => setCritical(event.target.checked)}
        />
        {t('critical')}
      </label>
      <Alert variant={variant}>
        <AlertTitle>{t('sampleTitle')}</AlertTitle>
        <AlertDescription>{t('sampleDescription')}</AlertDescription>
      </Alert>
      {renderCode(
        `<Alert variant="${variant}"><AlertTitle>${t('sampleTitle')}</AlertTitle></Alert>`,
      )}
    </div>
  )
}

const rows = [
  { id: 'audit-export', name: 'Audit export' },
  { id: 'project-index', name: 'Project index' },
  { id: 'asset-snapshot', name: 'Asset snapshot' },
]

function TableDemo({ renderCode }: DemoProps) {
  const { t } = useTranslation('assetComponents')
  const [query, setQuery] = useState('')
  const matches = rows.filter((row) =>
    row.name.toLowerCase().includes(query.toLowerCase()),
  )
  return (
    <>
      <label className="grid max-w-sm gap-1 text-sm">
        {t('filter')}
        <input
          className="role-input"
          type="search"
          value={query}
          onChange={(event) => setQuery(event.currentTarget.value)}
        />
      </label>
      <DataTable
        label={t('records')}
        rows={matches}
        columns={[{ key: 'name', label: t('name'), render: (row) => row.name }]}
        rowKey={(row) => row.id}
        empty={t('noRecords')}
      />
      {renderCode(
        '<DataTable\n  label={t("records")}\n  rows={filteredRows}\n  columns={columns}\n  rowKey={(row) => row.id}\n  empty={t("noRecords")}\n/>',
      )}
    </>
  )
}

function DialogDemo({ renderCode }: DemoProps) {
  const { t } = useTranslation('assetComponents')
  const [showCloseButton, setShowCloseButton] = useState(true)
  const [confirmed, setConfirmed] = useState(false)
  return (
    <>
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={showCloseButton}
          onChange={(event) => setShowCloseButton(event.currentTarget.checked)}
        />
        {t('showClose')}
      </label>
      <div className="flex flex-wrap items-center gap-3">
        <Dialog>
          <DialogTrigger asChild>
            <Button onClick={() => setConfirmed(false)}>
              {t('openDialog')}
            </Button>
          </DialogTrigger>
          <DialogContent showCloseButton={showCloseButton}>
            <DialogTitle>{t('dialogTitle')}</DialogTitle>
            <DialogDescription>{t('dialogDescription')}</DialogDescription>
            <DialogFooter showCloseButton>
              <DialogClose asChild>
                <Button onClick={() => setConfirmed(true)}>
                  {t('confirm')}
                </Button>
              </DialogClose>
            </DialogFooter>
          </DialogContent>
        </Dialog>
        <span role="status" className="text-sm text-muted-foreground">
          {confirmed && t('confirmed')}
        </span>
      </div>
      {renderCode(
        `<Dialog>\n  <DialogTrigger asChild><Button>{t("openDialog")}</Button></DialogTrigger>\n  <DialogContent showCloseButton={${showCloseButton}}>\n    <DialogTitle>{t("dialogTitle")}</DialogTitle>\n    <DialogDescription>{t("dialogDescription")}</DialogDescription>\n    <DialogFooter showCloseButton />\n  </DialogContent>\n</Dialog>`,
      )}
    </>
  )
}

function CommandDemo({ renderCode }: DemoProps) {
  const { t } = useTranslation('assetComponents')
  const [selected, setSelected] = useState('')
  return (
    <>
      <Command label={t('commands')} className="border">
        <CommandInput aria-label={t('filter')} placeholder={t('filter')} />
        <CommandList>
          <CommandEmpty>{t('noRecords')}</CommandEmpty>
          {rows.map((row) => (
            <CommandItem key={row.id} onSelect={setSelected}>
              {row.name}
            </CommandItem>
          ))}
        </CommandList>
      </Command>
      <span role="status" className="text-sm">
        {selected && t('selected', { value: selected })}
      </span>
      {renderCode(
        '<Command label={t("commands")}>\n  <CommandInput aria-label={t("filter")} />\n  <CommandList>\n    <CommandEmpty>{t("noRecords")}</CommandEmpty>\n    <CommandItem onSelect={setSelection}>Audit export</CommandItem>\n  </CommandList>\n</Command>',
      )}
    </>
  )
}

function DropdownDemo({ renderCode }: DemoProps) {
  const { t } = useTranslation('assetComponents')
  const [selected, setSelected] = useState('')
  return (
    <>
      <div className="flex flex-wrap items-center gap-3">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline">{t('actions')}</Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start">
            {rows.map((row) => (
              <DropdownMenuItem
                key={row.id}
                onSelect={() => setSelected(row.name)}
              >
                {row.name}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
        <span role="status" className="text-sm">
          {selected && t('selected', { value: selected })}
        </span>
      </div>
      {renderCode(
        '<DropdownMenu>\n  <DropdownMenuTrigger asChild><Button>{t("actions")}</Button></DropdownMenuTrigger>\n  <DropdownMenuContent>\n    <DropdownMenuItem onSelect={selectAction}>Audit export</DropdownMenuItem>\n  </DropdownMenuContent>\n</DropdownMenu>',
      )}
    </>
  )
}

function FeedbackDemo({ renderCode }: DemoProps) {
  const { t } = useTranslation('assetComponents')
  const [state, setState] = useState('loading')
  const states = ['loading', 'empty', 'error'] as const
  const feedback = {
    loading: <LoadingState />,
    empty: <EmptyState />,
    error: <ErrorState>{t('noRecords')}</ErrorState>,
  }
  const selected = states.find((value) => value === state) ?? 'loading'
  const code = {
    loading: '<LoadingState />',
    empty: '<EmptyState />',
    error: '<ErrorState>{t("loadFailed")}</ErrorState>',
  }
  return (
    <>
      <label className="grid max-w-sm gap-1 text-sm">
        {t('state')}
        <select
          className="role-input"
          value={state}
          onChange={(event) => setState(event.currentTarget.value)}
        >
          {states.map((value) => (
            <option key={value} value={value}>
              {t(value)}
            </option>
          ))}
        </select>
      </label>
      {feedback[selected]}
      {renderCode(code[selected])}
    </>
  )
}

function ToggleDemo({ renderCode }: DemoProps) {
  const { t } = useTranslation('assetComponents')
  const [outline, setOutline] = useState(true)
  const variant = outline ? 'outline' : 'default'
  return (
    <>
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={outline}
          onChange={(event) => setOutline(event.currentTarget.checked)}
        />
        {t('outline')}
      </label>
      <div>
        <Toggle variant={variant}>{t('pin')}</Toggle>
      </div>
      {renderCode(`<Toggle variant="${variant}">{t("pin")}</Toggle>`)}
    </>
  )
}

function TabsDemo({ renderCode }: DemoProps) {
  const { t } = useTranslation('assetComponents')
  const [mode, setMode] = useState<'manual' | 'automatic'>('manual')
  return (
    <>
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={mode === 'manual'}
          onChange={(event) =>
            setMode(event.currentTarget.checked ? 'manual' : 'automatic')
          }
        />
        {t('manual')}
      </label>
      <Tabs defaultValue="overview" activationMode={mode}>
        <TabsList aria-label={t('views')}>
          <TabsTrigger value="overview">{t('overview')}</TabsTrigger>
          <TabsTrigger value="details">{t('details')}</TabsTrigger>
        </TabsList>
        <TabsContent value="overview" className="p-3">
          {t('overviewContent')}
        </TabsContent>
        <TabsContent value="details" className="p-3">
          {t('detailsContent')}
        </TabsContent>
      </Tabs>
      {renderCode(
        `<Tabs defaultValue="overview" activationMode="${mode}">\n  <TabsList aria-label={t("views")}>\n    <TabsTrigger value="overview">{t("overview")}</TabsTrigger>\n    <TabsTrigger value="details">{t("details")}</TabsTrigger>\n  </TabsList>\n  <TabsContent value="overview">{t("overviewContent")}</TabsContent>\n  <TabsContent value="details">{t("detailsContent")}</TabsContent>\n</Tabs>`,
      )}
    </>
  )
}

function ToggleGroupDemo({ renderCode }: DemoProps) {
  const { t } = useTranslation('assetComponents')
  const [multiple, setMultiple] = useState(false)
  const items = (
    <>
      <ToggleGroupItem value="overview">{t('overview')}</ToggleGroupItem>
      <ToggleGroupItem value="details">{t('details')}</ToggleGroupItem>
    </>
  )
  return (
    <>
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={multiple}
          onChange={(event) => setMultiple(event.currentTarget.checked)}
        />
        {t('multiple')}
      </label>
      {multiple ? (
        <ToggleGroup
          key="multiple"
          type="multiple"
          aria-label={t('views')}
          variant="outline"
        >
          {items}
        </ToggleGroup>
      ) : (
        <ToggleGroup
          key="single"
          type="single"
          aria-label={t('views')}
          variant="outline"
        >
          {items}
        </ToggleGroup>
      )}
      {renderCode(
        `<ToggleGroup type="${multiple ? 'multiple' : 'single'}" aria-label={t("views")} variant="outline">\n  <ToggleGroupItem value="overview">{t("overview")}</ToggleGroupItem>\n  <ToggleGroupItem value="details">{t("details")}</ToggleGroupItem>\n</ToggleGroup>`,
      )}
    </>
  )
}

function DiffDemo({ renderCode }: DemoProps) {
  const { t } = useTranslation('assetComponents')
  const [same, setSame] = useState(false)
  return (
    <>
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={same}
          onChange={(event) => setSame(event.currentTarget.checked)}
        />
        {t('empty')}
      </label>
      <DiffEditor
        before={same ? {} : { enabled: false }}
        after={same ? {} : { enabled: true }}
        beforeLabel={t('before')}
        afterLabel={t('after')}
        label={t('diff')}
        empty={t('noRecords')}
      />
      {renderCode(
        '<DiffEditor before={before} after={after}\n  beforeLabel={t("before")} afterLabel={t("after")}\n  label={t("diff")} empty={t("noRecords")} />',
      )}
    </>
  )
}

function EmptyDemo({ renderCode }: DemoProps) {
  const { t } = useTranslation('assetComponents')
  const [media, setMedia] = useState(true)
  return (
    <>
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={media}
          onChange={(event) => setMedia(event.currentTarget.checked)}
        />
        {t('showIcon')}
      </label>
      <Empty className="border">
        <EmptyHeader>
          {media && (
            <EmptyMedia variant="icon">
              <Inbox aria-hidden="true" />
            </EmptyMedia>
          )}
          <EmptyTitle>{t('noRecords')}</EmptyTitle>
          <EmptyDescription>{t('emptyDetail')}</EmptyDescription>
        </EmptyHeader>
      </Empty>
      {renderCode(
        '<Empty>\n  <EmptyHeader>\n    <EmptyTitle>{t("noRecords")}</EmptyTitle>\n    <EmptyDescription>{t("emptyDetail")}</EmptyDescription>\n  </EmptyHeader>\n</Empty>',
      )}
    </>
  )
}

function EntityDemo({ renderCode }: DemoProps) {
  return (
    <>
      <div className="grid justify-items-start gap-2">
        <BusinessNumber value="VER-123" />
        <TechnicalID value="preview-record-001" />
      </div>
      {renderCode(
        '<BusinessNumber value={record.businessNumber} />\n<TechnicalID value={record.id} />',
      )}
    </>
  )
}

function SkeletonDemo({ renderCode }: DemoProps) {
  const { t } = useTranslation('assetComponents')
  const [wide, setWide] = useState(false)
  return (
    <>
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={wide}
          onChange={(event) => setWide(event.currentTarget.checked)}
        />
        {t('wide')}
      </label>
      <div role="status" aria-label={t('loading')} className="grid gap-2">
        <Skeleton
          aria-hidden="true"
          className={wide ? 'h-4 w-full' : 'h-4 w-1/2'}
        />
        <Skeleton aria-hidden="true" className="h-4 w-1/3" />
      </div>
      {renderCode(
        `<Skeleton aria-hidden="true" className="h-4 ${wide ? 'w-full' : 'w-1/2'}" />`,
      )}
    </>
  )
}

function LanguageDemo({ renderCode }: DemoProps) {
  const { t } = useTranslation('assetComponents')
  return (
    <>
      <p className="text-sm text-muted-foreground">{t('languagePreference')}</p>
      <div>
        <LanguageMenu />
      </div>
      {renderCode('<LanguageMenu />')}
    </>
  )
}

function ThemeDemo({ renderCode }: DemoProps) {
  const { t } = useTranslation('assetComponents')
  return (
    <>
      <p className="text-sm text-muted-foreground">{t('themePreference')}</p>
      <div>
        <ThemeMenu />
      </div>
      {renderCode('<ThemeMenu />')}
    </>
  )
}

function LocalizationDemo({ renderCode }: DemoProps) {
  return (
    <>
      <LocalizationPreview />
      {renderCode('<LocalizationPreview />')}
    </>
  )
}

function MarkDemo({ renderCode }: DemoProps) {
  return (
    <>
      <div className="flex items-center gap-3">
        <VerixMark className="verix-mark" />
        <strong>VERIX</strong>
      </div>
      {renderCode('<VerixMark className="verix-mark" />')}
    </>
  )
}

function FormDemo({ renderCode }: DemoProps) {
  const { t } = useTranslation(['assetComponents', 'frontendAssets'])
  const [invalid, setInvalid] = useState(false)
  const [disabled, setDisabled] = useState(false)
  return (
    <section className="grid gap-4">
      <div className="flex flex-wrap gap-4">
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={invalid}
            onChange={(event) => setInvalid(event.currentTarget.checked)}
          />
          {t('requiredState')}
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={disabled}
            onChange={(event) => setDisabled(event.currentTarget.checked)}
          />
          {t('frontendAssets:disabled')}
        </label>
      </div>
      <div className="grid gap-4 rounded-md border bg-card p-4 sm:grid-cols-2">
        <FormField
          label={t('fieldLabel')}
          description={t('fieldDescription')}
          error={invalid ? t('fieldError') : undefined}
        >
          {(control) => <TextInput {...control} disabled={disabled} required />}
        </FormField>
        <FormField label={t('fieldSearch')}>
          {(control) => (
            <TextInput {...control} type="search" disabled={disabled} />
          )}
        </FormField>
        <FormField label={t('fieldNotes')}>
          {(control) => <Textarea {...control} disabled={disabled} />}
        </FormField>
      </div>
      {renderCode(
        '<FormField label={t("fieldLabel")} error={error}>\n  {(control) => <TextInput {...control} required />}\n</FormField>',
      )}
    </section>
  )
}

const demos = {
  'component.shared.alert': { Demo: AlertDemo, level: 'interactive' },
  'component.shared.button': { Demo: ButtonDemo, level: 'interactive' },
  'component.shared.command': { Demo: CommandDemo, level: 'interactive' },
  'component.shared.data-table': { Demo: TableDemo, level: 'interactive' },
  'component.shared.dialog': { Demo: DialogDemo, level: 'interactive' },
  'component.shared.diff-editor': { Demo: DiffDemo, level: 'interactive' },
  'component.shared.dropdown-menu': {
    Demo: DropdownDemo,
    level: 'interactive',
  },
  'component.shared.empty': { Demo: EmptyDemo, level: 'interactive' },
  'component.shared.entity-id': { Demo: EntityDemo, level: 'interactive' },
  'component.shared.feedback': { Demo: FeedbackDemo, level: 'interactive' },
  'component.shared.form-field': { Demo: FormDemo, level: 'interactive' },
  'component.shared.language-menu': {
    Demo: LanguageDemo,
    level: 'interactive',
  },
  'component.shared.localization-preview': {
    Demo: LocalizationDemo,
    level: 'preview',
  },
  'component.shared.skeleton': { Demo: SkeletonDemo, level: 'interactive' },
  'component.shared.tabs': { Demo: TabsDemo, level: 'interactive' },
  'component.shared.theme-menu': { Demo: ThemeDemo, level: 'interactive' },
  'component.shared.toggle': { Demo: ToggleDemo, level: 'interactive' },
  'component.shared.toggle-group': {
    Demo: ToggleGroupDemo,
    level: 'interactive',
  },
  'component.shared.verix-mark': { Demo: MarkDemo, level: 'preview' },
} as const

export const componentDemoCoverage = Object.fromEntries(
  Object.entries(demos).map(([id, { level }]) => [id, level]),
)

export function ComponentDemo({
  asset,
  renderCode,
}: DemoProps & { asset: AssetRecord }) {
  const { t } = useTranslation('frontendAssets')
  const entry = Object.hasOwn(demos, asset.assetId)
    ? demos[asset.assetId as keyof typeof demos]
    : undefined
  return entry ? (
    <div className="grid gap-4">
      <entry.Demo renderCode={renderCode} />
    </div>
  ) : (
    <p className="text-sm text-muted-foreground">{t('noPreview')}</p>
  )
}

function ComponentSpecimen({ assetId }: { assetId: string }) {
  const { t } = useTranslation('assetComponents')
  switch (assetId) {
    case 'component.shared.button':
      return (
        <div className="flex flex-wrap gap-2">
          <Button size="sm">{t('runAction')}</Button>
          <Button size="sm" variant="outline">
            {t('details')}
          </Button>
          <Button size="icon-sm" variant="secondary" aria-label={t('confirm')}>
            <Check aria-hidden="true" />
          </Button>
        </div>
      )
    case 'component.shared.alert':
      return (
        <Alert variant="destructive">
          <AlertTitle>{t('runFailed')}</AlertTitle>
        </Alert>
      )
    case 'component.shared.command':
      return (
        <Command label={t('commands')} className="border">
          <CommandInput aria-label={t('filter')} placeholder={t('filter')} />
          <CommandList>
            <CommandItem>{t('runAction')}</CommandItem>
          </CommandList>
        </Command>
      )
    case 'component.shared.data-table':
      return (
        <DataTable
          label={t('records')}
          rows={rows.slice(0, 2)}
          columns={[
            { key: 'name', label: t('name'), render: (row) => row.name },
          ]}
          rowKey={(row) => row.id}
          empty={t('noRecords')}
        />
      )
    case 'component.shared.dialog':
      return (
        <Dialog>
          <DialogTrigger asChild>
            <Button variant="outline" size="sm">
              {t('openDialog')}
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogTitle>{t('dialogTitle')}</DialogTitle>
            <DialogDescription>{t('dialogDescription')}</DialogDescription>
          </DialogContent>
        </Dialog>
      )
    case 'component.shared.diff-editor':
      return (
        <DiffEditor
          before={{ enabled: false }}
          after={{ enabled: true }}
          beforeLabel={t('before')}
          afterLabel={t('after')}
          label={t('diff')}
          empty={t('noRecords')}
        />
      )
    case 'component.shared.dropdown-menu':
      return (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" size="sm">
              {t('actions')} <ChevronDown aria-hidden="true" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent>
            <DropdownMenuItem>{t('runAction')}</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      )
    case 'component.shared.empty':
      return (
        <Empty className="min-h-20 gap-2 border p-2">
          <EmptyHeader>
            <EmptyTitle>{t('noRecords')}</EmptyTitle>
          </EmptyHeader>
        </Empty>
      )
    case 'component.shared.entity-id':
      return <BusinessNumber value="VER-123" />
    case 'component.shared.feedback':
      return <ErrorState>{t('runFailed')}</ErrorState>
    case 'component.shared.form-field':
      return (
        <FormField label={t('fieldLabel')}>
          {(control) => <TextInput {...control} defaultValue="run-0248" />}
        </FormField>
      )
    case 'component.shared.language-menu':
      return <LanguageMenu />
    case 'component.shared.localization-preview':
      return <LocalizationPreview />
    case 'component.shared.skeleton':
      return (
        <div className="grid w-full gap-2">
          <Skeleton className="h-4 w-3/4 animate-none" />
          <Skeleton className="h-4 w-1/2 animate-none" />
        </div>
      )
    case 'component.shared.tabs':
      return (
        <Tabs defaultValue="overview">
          <TabsList aria-label={t('views')}>
            <TabsTrigger value="overview">{t('overview')}</TabsTrigger>
            <TabsTrigger value="details">{t('details')}</TabsTrigger>
          </TabsList>
        </Tabs>
      )
    case 'component.shared.theme-menu':
      return <ThemeMenu />
    case 'component.shared.toggle':
      return (
        <Toggle defaultPressed variant="outline">
          {t('pin')}
        </Toggle>
      )
    case 'component.shared.toggle-group':
      return (
        <ToggleGroup
          type="single"
          variant="outline"
          defaultValue="overview"
          aria-label={t('views')}
        >
          <ToggleGroupItem value="overview">{t('overview')}</ToggleGroupItem>
          <ToggleGroupItem value="details">{t('details')}</ToggleGroupItem>
        </ToggleGroup>
      )
    case 'component.shared.verix-mark':
      return <VerixMark className="verix-mark" />
    default:
      return null
  }
}

export function ComponentPreviewCard({ assetId }: { assetId: string }) {
  return (
    <div inert className="flex w-full min-w-0 items-center justify-center">
      <ComponentSpecimen assetId={assetId} />
    </div>
  )
}
