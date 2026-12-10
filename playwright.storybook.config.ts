import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: './tests/storybook',
  use: { baseURL: 'http://127.0.0.1:6006', browserName: 'chromium' },
  reporter: 'list',
  webServer: {
    command: 'npm run storybook -- --ci --host 127.0.0.1',
    url: 'http://127.0.0.1:6006/index.json',
    reuseExistingServer: false,
    timeout: 120_000,
  },
})
