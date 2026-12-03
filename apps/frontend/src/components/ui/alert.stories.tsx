import type { Meta, StoryObj } from '@storybook/react-vite'
import { useTranslation } from 'react-i18next'

import { Alert, AlertDescription, AlertTitle } from './alert'

const meta = {
  title: 'VERIX/Components/Alert',
  component: Alert,
  args: { variant: 'default' },
  argTypes: {
    variant: { control: 'select', options: ['default', 'destructive'] },
  },
} satisfies Meta<typeof Alert>

export default meta
type Story = StoryObj<typeof meta>

function AlertPreview(args: Story['args']) {
  const { t } = useTranslation('gallery')
  return (
    <Alert {...args}>
      <AlertTitle>{t('alertTitle')}</AlertTitle>
      <AlertDescription>{t('alertDescription')}</AlertDescription>
    </Alert>
  )
}

export const Playground: Story = {
  render: (args) => <AlertPreview {...args} />,
}
export const Destructive: Story = {
  args: { variant: 'destructive' },
  render: (args) => <AlertPreview {...args} />,
}
