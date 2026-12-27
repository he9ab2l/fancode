import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    host: '127.0.0.1',
    port: 5180,
    strictPort: true,
    allowedHosts: ['.p.prized.dev'],
  },
  test: {
    environment: 'jsdom',
    include: ['src/**/*.test.{ts,tsx}', 'server/**/*.test.{ts,tsx}'],
    env: { NODE_ENV: 'test' },
    setupFiles: ['src/test-setup.ts'],
  },
  build: {
    chunkSizeWarningLimit: 1800,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes('node_modules')) return
          if (id.includes('/react/') || id.includes('/react-dom/') || id.includes('/react-router')) return 'react'
          if (id.includes('/@radix-ui/')) return 'radix'
          if (id.includes('/monaco-editor/') || id.includes('/@monaco-editor/')) return 'monaco'
          if (id.includes('/recharts/') || id.includes('/d3-')) return 'charts'
          if (
            id.includes('/react-markdown/') ||
            id.includes('/remark-') ||
            id.includes('/rehype-') ||
            id.includes('/katex/') ||
            id.includes('/unified/') ||
            id.includes('/mdast-') ||
            id.includes('/hast-')
          ) {
            return 'markdown'
          }
          if (id.includes('/cmdk/') || id.includes('/fuse.js/')) return 'search'
        },
      },
    },
  },
})
