import type { Preview } from '@storybook/react-vite'
import '../src/index.css'
import '../src/App.css'

const preview: Preview = {
  parameters: {
    layout: 'padded',
    a11y: { test: 'error' },
    chromatic: { viewports: [390, 1280] },
  },
}
export default preview
