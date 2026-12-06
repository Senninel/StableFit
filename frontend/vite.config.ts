/// <reference types="vitest/config" />
import { fileURLToPath, URL } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  server: {
    port: 5173,
    strictPort: true,
    // Listen on the LAN too, so a phone on the same Wi-Fi can open http://<PC IP>:5173.
    host: true,
    // The app calls the API same-origin (VITE_API_URL is empty), as behind nginx in Docker:
    // the dev server forwards /api to the API container, so the auth cookie belongs to
    // whatever host the page was opened on (localhost or the LAN IP) and CORS never applies.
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
  },
})
