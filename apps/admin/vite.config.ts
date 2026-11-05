import { resolve } from 'node:path'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // Lúc phát triển: API phát hành (Worker) chạy bằng `npm run api` ở cổng 8787.
  server: { proxy: { '/api': 'http://localhost:8787' } },
  resolve: {
    alias: { '@shared': resolve(import.meta.dirname, '../../packages/shared/src') }
  }
})
