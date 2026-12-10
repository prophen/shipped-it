import type { Meta, StoryObj } from '@storybook/react-vite'
import Cassette from './Cassette'

const meta = {
  title: 'Mixtape/Cassette',
  component: Cassette,
  args: { name: 'Nikema Prophet', year: 2026 },
} satisfies Meta<typeof Cassette>
export default meta
type Story = StoryObj<typeof meta>

// A cassette fills its container, so give it the width it has in the tape panel.
export const Default: Story = { decorators: [Story => <div style={{ width: 'min(320px, 100%)' }}><Story /></div>] }
export const Large: Story = { args: { large: true } }
export const HalfPlayed: Story = { args: { large: true, progress: 0.5 } }
export const LongName: Story = { args: { name: 'A very long creator name for a year of shipping', large: true } }
