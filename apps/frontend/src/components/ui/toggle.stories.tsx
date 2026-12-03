import type { Meta, StoryObj } from '@storybook/react-vite'
import { useTranslation } from 'react-i18next'

import { Toggle } from './toggle'

const meta = {
  title: 'VERIX/Components/Toggle',
  component: Toggle,
  args: {
    variant: 'default',
    size: 'default',
    defaultPressed: false,
    disabled: false,
  },
  argTypes: {
    variant: { control: 'select', options: ['default', 'outline'] },
    size: { control: 'select', options: ['sm', 'default', 'lg'] },
  },
} satisfies Meta<typeof Toggle>

export default meta
type Story = StoryObj<typeof meta>

function TogglePreview(args: Story['args']) {
  const { t } = useTranslation('gallery')
  return (
    <Toggle key={String(args?.defaultPressed)} {...args}>
      {t('toggle')}
    </Toggle>
  )
}

export const Playground: Story = {
  render: (args) => <TogglePreview {...args} />,
}
