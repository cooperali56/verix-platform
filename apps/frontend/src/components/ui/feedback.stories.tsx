import type { Meta, StoryObj } from '@storybook/react-vite'
import { useTranslation } from 'react-i18next'

import { Button } from './button'
import { EmptyState, ErrorState, LoadingState } from './feedback'
import { LocalizationPreview } from './localization-preview'

const meta = { title: 'VERIX/Feedback', component: EmptyState } satisfies Meta<
  typeof EmptyState
>
export default meta
type Story = StoryObj<typeof meta>

function ErrorPreview() {
  const { t } = useTranslation()
  return <ErrorState>{t('retryLater')}</ErrorState>
}

function ActionsPreview() {
  const { t } = useTranslation('gallery')
  return (
    <div className="flex flex-wrap gap-3">
      <Button>{t('primary')}</Button>
      <Button variant="outline">{t('outline')}</Button>
      <Button variant="secondary">{t('secondary')}</Button>
    </div>
  )
}

export const Empty: Story = {}
export const Loading: Story = { render: () => <LoadingState /> }
export const Error: Story = { render: () => <ErrorPreview /> }
export const Actions: Story = { render: () => <ActionsPreview /> }
export const LocalizedFormats: Story = { render: () => <LocalizationPreview /> }
