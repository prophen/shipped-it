import type { Meta, StoryObj } from '@storybook/react-vite'
import RecordingTape from './RecordingTape'

const meta = {
  title: 'Mixtape/Recording',
  component: RecordingTape,
  args: { name: 'Nikema Prophet', year: 2026, elapsed: 12 },
} satisfies Meta<typeof RecordingTape>
export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}
export const LongHandle: Story = { args: { name: 'a-very-long-publication-name.substack.com', elapsed: 64 } }
