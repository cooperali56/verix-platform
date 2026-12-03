import type { Meta, StoryObj } from '@storybook/react-vite'
import { useTranslation } from 'react-i18next'

import { FormField, Textarea, TextInput } from './form-field'

function FormFieldExample({
  invalid,
  disabled,
}: {
  invalid: boolean
  disabled: boolean
}) {
  const { t } = useTranslation('assetComponents')
  return (
    <div className="grid max-w-sm gap-4">
      <FormField
        label={t('fieldLabel')}
        description={t('fieldDescription')}
        error={invalid ? t('fieldError') : undefined}
      >
        {(control) => <TextInput {...control} disabled={disabled} />}
      </FormField>
      <FormField label={t('fieldNotes')}>
        {(control) => <Textarea {...control} disabled={disabled} />}
      </FormField>
    </div>
  )
}

const meta = {
  title: 'Shared/Form fields',
  component: FormFieldExample,
  args: { invalid: false, disabled: false },
} satisfies Meta<typeof FormFieldExample>

export default meta
type Story = StoryObj<typeof meta>
export const Default: Story = {}
export const Invalid: Story = { args: { invalid: true } }
export const Disabled: Story = { args: { disabled: true } }
