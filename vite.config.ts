/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { companion } from './server/companionPlugin.ts'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), companion()],
  // Listen on the LAN so the TV (or another device) can open it over wifi.
  server: { host: true },
  preview: { host: true },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
  },
})
