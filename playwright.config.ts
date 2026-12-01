import { defineConfig, devices } from '@playwright/test'

const basePath = process.env.VITE_BASE_PATH || '/'
const url = 'http://127.0.0.1:4175' + basePath

export default defineConfig({
  testDir: './tests/e2e',
  retries: process.env.CI ? 1 : 0,
  use: { baseURL: url, trace: 'retain-on-failure', locale: 'pt-BR', timezoneId: 'America/Sao_Paulo' },
  projects: [
    { name: 'Desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 950 } } },
    { name: 'Celular', use: { ...devices['Pixel 7'] } },
  ],
  webServer: {
    command: 'npm run preview -- --host 127.0.0.1 --port 4175 --strictPort',
    url, reuseExistingServer: !process.env.CI,
  },
})
