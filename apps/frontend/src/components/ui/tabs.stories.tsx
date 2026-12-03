import type { Meta, StoryObj } from '@storybook/react-vite'
import { useTranslation } from 'react-i18next'

import { Tabs, TabsContent, TabsList, TabsTrigger } from './tabs'

function TabsPreview({ defaultValue }: { defaultValue: 'first' | 'second' }) {
  const { t } = useTranslation('gallery')
  return (
    <Tabs
      key={defaultValue}
      defaultValue={defaultValue}
      activationMode="manual"
    >
      <TabsList aria-label={t('tabs')}>
        <TabsTrigger value="first">{t('tabOne')}</TabsTrigger>
        <TabsTrigger value="second">{t('tabTwo')}</TabsTrigger>
      </TabsList>
      <TabsContent value="first" className="mt-3 text-sm">
        {t('tabOneContent')}
      </TabsContent>
      <TabsContent value="second" className="mt-3 text-sm">
        {t('tabTwoContent')}
      </TabsContent>
    </Tabs>
  )
}

const meta = {
  title: 'VERIX/Components/Tabs',
  component: TabsPreview,
  args: { defaultValue: 'first' },
  argTypes: {
    defaultValue: { control: 'select', options: ['first', 'second'] },
  },
} satisfies Meta<typeof TabsPreview>

export default meta
type Story = StoryObj<typeof meta>

export const Playground: Story = {}
