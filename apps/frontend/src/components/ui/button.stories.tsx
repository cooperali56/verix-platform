import type { Meta, StoryObj } from '@storybook/react-vite'
import { useTranslation } from 'react-i18next'

import { Button } from './button'

const meta = {
  title: 'VERIX/Components/Button',
  component: Button,
  args: { variant: 'default', size: 'default', disabled: false },
  argTypes: {
    variant: {
      control: 'select',
      options: [
        'default',
        'destructive',
        'outline',
        'secondary',
        'ghost',
        'link',
      ],
    },
    size: {
      control: 'select',
      options: [
        'xs',
        'sm',
        'default',
        'lg',
        'icon',
        'icon-xs',
        'icon-sm',
        'icon-lg',
      ],
    },
    asChild: { table: { disable: true } },
    children: { table: { disable: true } },
  },
} satisfies Meta<typeof Button>

export default meta
type Story = StoryObj<typeof meta>

function ButtonPreview(args: Story['args']) {
  const { t } = useTranslation('gallery')
  return <Button {...args}>{t('primary')}</Button>
}

export const Playground: Story = {
  render: (args) => <ButtonPreview {...args} />,
}
export const OutlineLarge: Story = {
  args: { variant: 'outline', size: 'lg' },
  render: (args) => <ButtonPreview {...args} />,
}
export const Disabled: Story = {
  args: { disabled: true },
  render: (args) => <ButtonPreview {...args} />,
}
