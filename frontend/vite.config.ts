/// <reference types="vitest/config" />
import { fileURLToPath, URL } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import basicSsl from '@vitejs/plugin-basic-ssl'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    // Serves the dev server over https with a self-signed certificate (generated once, cached in
    // node_modules/.vite/basic-ssl). Phone browsers only allow geolocation and the camera in a
    // secure context: https, or http on localhost. The browser warns once per device ("not private").
    basicSsl({ name: 'stablefit-dev' }),
  ],
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  server: {
    port: 5173,
    strictPort: true,
    // Listen on the LAN too, so a phone on the same Wi-Fi can open https://<PC IP>:5173.
    host: true,
    // The app calls the API same-origin (VITE_API_URL is empty), as behind nginx in Docker:
    // the dev server forwards /api to the API container, so the auth cookie belongs to
    // whatever host the page was opened on (localhost or the LAN IP) and CORS never applies.
    // Only browser -> Vite is https; Vite -> API stays plain http on this machine. The API then
    // sees http and (in Development) leaves the cookie's Secure flag off, which an https page
    // still sends back to the same host.
    proxy: {
      '/api': { target: 'http://localhost:5225' },
    },
  },
  test: {
    environment: 'jsdom',
    globals: false,
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/**/*.test.{ts,tsx}'],
    css: false,
    // Romania's time zone (UTC+2/+3): date tests then catch the "after midnight the UTC date is
    // still yesterday" bug, which a UTC machine (CI) would never show.
    env: { TZ: 'Europe/Bucharest' },
    // `npm run test:coverage` writes coverage/lcov.info, which CI hands to SonarCloud.
    // Only app code counts: tests, test setup, e2e, generated API code and config files are left out.
    coverage: {
      provider: 'v8',
      // projectRoot '..': paths in lcov.info start with frontend/src/..., matching the files that
      // SonarCloud (scanning from the repo root) knows, instead of relying on it to resolve src/....
      reporter: ['text-summary', ['lcov', { projectRoot: '..' }]],
      reportsDirectory: './coverage',
      include: ['src/**/*.{ts,tsx}'],
      exclude: [
        'src/**/*.test.{ts,tsx}',
        'src/test/**',
        'src/api/generated/**',
        'src/**/*.d.ts',
        'src/main.tsx',
      ],
    },
  },
})
