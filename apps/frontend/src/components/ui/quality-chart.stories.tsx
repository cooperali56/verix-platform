import type { Meta, StoryObj } from '@storybook/react-vite'

import { QualityChart, qualityChartKinds } from './quality-chart'

const meta = {
  title: 'VERIX/Quality Chart',
  component: QualityChart,
  args: {
    label: 'Quality',
    kind: 'line',
    points: [
      { id: '1', label: '12/01', passed: 30, failed: 11 },
      { id: '2', label: '12/02', passed: 43, failed: 7 },
      { id: '3', label: '12/03', passed: 52, failed: 4 },
    ],
  },
  argTypes: {
    kind: { control: 'select', options: qualityChartKinds },
  },
} satisfies Meta<typeof QualityChart>

export default meta

type Story = StoryObj<typeof meta>
export const Default: Story = {}
export const StackedColumn: Story = { args: { kind: 'stacked' } }
export const StatusRing: Story = { args: { kind: 'donut' } }
export const Heatmap: Story = { args: { kind: 'heatmap' } }
export const Empty: Story = { args: { points: [] } }
export const Error: Story = { args: { error: 'Metrics unavailable.' } }
