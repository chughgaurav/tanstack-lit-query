import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'

const source = (path) => fileURLToPath(new URL(path, import.meta.url))
export default defineConfig({
  resolve: {
    alias: {
      '@demo/before': source('./src/before/index.ts'),
      '@demo/after': source('./src/after/index.ts'),
      '@tanstack/query-core': source('./src/query-core/index.ts'),
    },
  },
  build: { target: 'es2022', minify: true, sourcemap: false },
  preview: { host: '0.0.0.0', port: 3000, strictPort: true, allowedHosts: true },
})
