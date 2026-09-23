import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  test: {
    environment: 'jsdom',
    setupFiles: './src/test/setup.js',
    include: ['src/**/*.test.{js,jsx}'],
    css: false,
    // Dashboard smoke tests lazy-load large route graphs. Running those files in
    // parallel causes transform contention and intermittent timeouts on CI.
    fileParallelism: false,
    testTimeout: 10000,
    restoreMocks: true,
    unstubGlobals: true,
  },
})
