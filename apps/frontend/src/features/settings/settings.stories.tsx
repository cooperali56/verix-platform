import type { Meta, StoryObj } from '@storybook/react-vite'

import { SettingsPage } from './index'

const meta = {
  title: 'VERIX/Settings',
  component: SettingsPage,
} satisfies Meta<typeof SettingsPage>
export default meta

export const Preferences: StoryObj<typeof meta> = {}
