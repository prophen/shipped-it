import type { Meta, StoryObj } from '@storybook/react-vite'
import CoverageNote from './CoverageNote'
import type { SourceFacts } from '../lib/types'

const facts: SourceFacts = {
  source: 'github', status: 'ok', items: [],
  coverage: {
    count: 12, oldest: '2026-01-10', newest: '2026-12-01', truncated: false,
    completeness: 'complete', periodStart: '2026-01-01', periodEnd: '2026-12-09',
    note: 'Public, owned, non-fork repositories within the stated period.',
  },
}
const meta = {
  title: 'Data/CoverageNote', component: CoverageNote, args: { facts },
} satisfies Meta<typeof CoverageNote>
export default meta
type Story = StoryObj<typeof meta>

export const Complete: Story = {}
export const Partial: Story = {
  args: { facts: { ...facts, coverage: { ...facts.coverage, completeness: 'partial', note: 'Some histories could not be read. Counts are partial.' } } },
}
export const Imported: Story = {
  args: { facts: { ...facts, coverage: { ...facts.coverage, completeness: 'imported', note: 'User-supplied public metadata; ownership is not independently verified.' } } },
}
export const Unavailable: Story = { args: { facts: { ...facts, status: 'error' } } }
export const Expanded: Story = {
  play: async ({ canvasElement }) => { canvasElement.querySelector('details')?.setAttribute('open', '') },
}
