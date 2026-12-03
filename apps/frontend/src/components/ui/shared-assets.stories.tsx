import type { Meta, StoryObj } from '@storybook/react-vite'
import { Inbox } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import { Button } from './button'
import {
  Command,
  CommandInput,
  CommandList,
  CommandEmpty,
  CommandItem,
} from './command'
import { DataTable } from './data-table'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogTitle,
  DialogTrigger,
} from './dialog'
import { DiffEditor } from './diff-editor'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from './dropdown-menu'
import {
  Empty,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
  EmptyDescription,
} from './empty'
import { BusinessNumber, TechnicalID } from './entity-id'
import { LanguageMenu } from './language-menu'
import { Skeleton } from './skeleton'
import { ThemeMenu } from './theme-menu'
import { ToggleGroup, ToggleGroupItem } from './toggle-group'
import { VerixMark } from './verix-mark'

const meta = { title: 'VERIX/Components/Shared assets' } satisfies Meta
export default meta
type Story = StoryObj<typeof meta>
type DemoOptions = { empty: boolean }

function DialogExample({ showCloseButton }: { showCloseButton: boolean }) {
  const { t } = useTranslation('assetComponents')
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button>{t('openDialog')}</Button>
      </DialogTrigger>
      <DialogContent showCloseButton={showCloseButton}>
        <DialogTitle>{t('dialogTitle')}</DialogTitle>
        <DialogDescription>{t('dialogDescription')}</DialogDescription>
        <DialogFooter showCloseButton />
      </DialogContent>
    </Dialog>
  )
}

export const DialogControls: StoryObj<typeof DialogExample> = {
  args: { showCloseButton: true },
  argTypes: { showCloseButton: { control: 'boolean' } },
  render: (args) => <DialogExample {...args} />,
}

function TableExample({ empty }: DemoOptions) {
  const { t } = useTranslation('assetComponents')
  const rows = [
    { id: '1', name: 'Audit export' },
    { id: '2', name: 'Project index' },
  ]
  return (
    <DataTable
      label={t('records')}
      rows={empty ? [] : rows}
      columns={[{ key: 'name', label: t('name'), render: (row) => row.name }]}
      rowKey={(row) => row.id}
      empty={t('noRecords')}
    />
  )
}

export const DataTableControls: StoryObj<typeof TableExample> = {
  args: { empty: false },
  argTypes: { empty: { control: 'boolean' } },
  render: (args) => <TableExample {...args} />,
}

function CommandExample() {
  const { t } = useTranslation('assetComponents')
  return (
    <Command label={t('commands')} className="border">
      <CommandInput aria-label={t('filter')} placeholder={t('filter')} />
      <CommandList>
        <CommandEmpty>{t('noRecords')}</CommandEmpty>
        <CommandItem>Audit export</CommandItem>
        <CommandItem>Project index</CommandItem>
      </CommandList>
    </Command>
  )
}

export const CommandSearch: Story = { render: () => <CommandExample /> }

function DiffExample({ empty }: DemoOptions) {
  const { t } = useTranslation('assetComponents')
  return (
    <DiffEditor
      before={empty ? {} : { enabled: false }}
      after={empty ? {} : { enabled: true }}
      beforeLabel={t('before')}
      afterLabel={t('after')}
      label={t('diff')}
      empty={t('noRecords')}
    />
  )
}

export const DiffControls: StoryObj<typeof DiffExample> = {
  args: { empty: false },
  argTypes: { empty: { control: 'boolean' } },
  render: (args) => <DiffExample {...args} />,
}

function DropdownExample() {
  const { t } = useTranslation('assetComponents')
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline">{t('actions')}</Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start">
        <DropdownMenuItem>Audit export</DropdownMenuItem>
        <DropdownMenuItem>Project index</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export const Dropdown: Story = { render: () => <DropdownExample /> }

function EmptyExample({ showIcon }: { showIcon: boolean }) {
  const { t } = useTranslation('assetComponents')
  return (
    <Empty className="border">
      <EmptyHeader>
        {showIcon && (
          <EmptyMedia variant="icon">
            <Inbox aria-hidden="true" />
          </EmptyMedia>
        )}
        <EmptyTitle>{t('noRecords')}</EmptyTitle>
        <EmptyDescription>{t('emptyDetail')}</EmptyDescription>
      </EmptyHeader>
    </Empty>
  )
}

export const EmptyControls: StoryObj<typeof EmptyExample> = {
  args: { showIcon: true },
  argTypes: { showIcon: { control: 'boolean' } },
  render: (args) => <EmptyExample {...args} />,
}

export const EntityIdentifier: Story = {
  render: () => (
    <div className="grid justify-items-start gap-2">
      <BusinessNumber value="VER-123" />
      <TechnicalID value="preview-record-001" />
    </div>
  ),
}
export const LanguagePicker: Story = { render: () => <LanguageMenu /> }

function SkeletonExample({ wide }: { wide: boolean }) {
  const { t } = useTranslation('assetComponents')
  return (
    <div className="grid gap-2" role="status" aria-label={t('loading')}>
      <Skeleton
        className={wide ? 'h-4 w-full' : 'h-4 w-1/2'}
        aria-hidden="true"
      />
      <Skeleton className="h-4 w-1/3" aria-hidden="true" />
    </div>
  )
}

export const SkeletonControls: StoryObj<typeof SkeletonExample> = {
  args: { wide: false },
  argTypes: { wide: { control: 'boolean' } },
  render: (args) => <SkeletonExample {...args} />,
}
export const ThemePicker: Story = { render: () => <ThemeMenu /> }

function ToggleGroupExample({ multiple }: { multiple: boolean }) {
  const { t } = useTranslation('assetComponents')
  const items = (
    <>
      <ToggleGroupItem value="overview">{t('overview')}</ToggleGroupItem>
      <ToggleGroupItem value="details">{t('details')}</ToggleGroupItem>
    </>
  )
  return multiple ? (
    <ToggleGroup
      key="multiple"
      type="multiple"
      variant="outline"
      aria-label={t('views')}
    >
      {items}
    </ToggleGroup>
  ) : (
    <ToggleGroup
      key="single"
      type="single"
      variant="outline"
      aria-label={t('views')}
    >
      {items}
    </ToggleGroup>
  )
}

export const ToggleGroupControls: StoryObj<typeof ToggleGroupExample> = {
  args: { multiple: false },
  argTypes: { multiple: { control: 'boolean' } },
  render: (args) => <ToggleGroupExample {...args} />,
}
export const BrandMark: Story = {
  render: () => (
    <div className="flex items-center gap-3">
      <VerixMark className="verix-mark" />
      <strong>VERIX</strong>
    </div>
  ),
}
