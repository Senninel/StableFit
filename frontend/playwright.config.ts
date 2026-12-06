import { defineConfig } from '@playwright/test'

// Visual/state checks against the real dev stack: Vite on https://localhost:5173 (self-signed), which proxies
// /api to the API from docker compose on http://localhost:5225. Screenshots land in e2e/screenshots (git-ignored).
export default defineConfig({
  testDir: 'e2e',
  // Deletes the e2e-…@exemplu.ro accounts the specs register (psql in the postgres container).
  globalTeardown: './e2e/global-teardown.ts',
  fullyParallel: false,
  workers: 1,
  reporter: 'list',
  // ignoreHTTPSErrors: the dev certificate is self-signed (vite.config.ts, basic-ssl).
  use: { baseURL: 'https://localhost:5173', locale: 'ro-RO', ignoreHTTPSErrors: true },
  projects: [
    {
      name: 'mobile-dark',
      use: { viewport: { width: 390, height: 844 }, colorScheme: 'dark' },
      metadata: { theme: 'dark' },
    },
    {
      name: 'mobile-light',
      use: { viewport: { width: 390, height: 844 }, colorScheme: 'light' },
      metadata: { theme: 'light' },
    },
    {
      name: 'desktop-dark',
      use: { viewport: { width: 1280, height: 800 }, colorScheme: 'dark' },
      metadata: { theme: 'dark' },
    },
    {
      name: 'desktop-light',
      use: { viewport: { width: 1280, height: 800 }, colorScheme: 'light' },
      metadata: { theme: 'light' },
    },
  ],
  webServer: {
    command: 'npm run dev',
    url: 'https://localhost:5173',
    ignoreHTTPSErrors: true,
    reuseExistingServer: true,
    timeout: 60_000,
  },
})
