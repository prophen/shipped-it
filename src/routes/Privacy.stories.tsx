import type { Meta, StoryObj } from '@storybook/react-vite'
import Privacy from './Privacy'

const meta = { title: 'Pages/Privacy', component: Privacy } satisfies Meta<typeof Privacy>
export default meta
type Story = StoryObj<typeof meta>
export const Default: Story = {}
