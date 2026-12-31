import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export function resolveManualChunk(id: string): string | undefined {
  const normalizedId = id.replace(/\\/g, '/')
  if (normalizedId.includes('vite/preload-helper')) return 'react'
  if (!normalizedId.includes('/node_modules/')) return
  if (
    normalizedId.includes('/node_modules/monaco-editor/') ||
    normalizedId.includes('/node_modules/@monaco-editor/')
  ) {
    return 'monaco'
  }
  if (
    normalizedId.includes('/node_modules/react/') ||
    normalizedId.includes('/node_modules/react-dom/') ||
    normalizedId.includes('/node_modules/react-router/') ||
    normalizedId.includes('/node_modules/react-router-dom/')
  ) {
    return 'react'
  }
  if (normalizedId.includes('/node_modules/@radix-ui/')) return 'radix'
  if (normalizedId.includes('/node_modules/recharts/') || normalizedId.includes('/node_modules/d3-')) {
    return 'charts'
  }
  if (
    normalizedId.includes('/node_modules/react-markdown/') ||
    normalizedId.includes('/node_modules/remark-') ||
    normalizedId.includes('/node_modules/rehype-') ||
    normalizedId.includes('/node_modules/katex/') ||
    normalizedId.includes('/node_modules/unified/') ||
    normalizedId.includes('/node_modules/mdast-') ||
    normalizedId.includes('/node_modules/hast-')
  ) {
    return 'markdown'
  }
  if (normalizedId.includes('/node_modules/cmdk/') || normalizedId.includes('/node_modules/fuse.js/')) {
    return 'search'
  }
}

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
        manualChunks: resolveManualChunk,
      },
    },
  },
})
