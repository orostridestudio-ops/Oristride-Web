import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { defineConfig } from 'electron-vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

const sharedAlias = { '@shared': resolve(__dirname, '../../packages/shared/src') }

// .env ở gốc repo: ORO_CDN_URL = địa chỉ công khai của kho game (R2). Bỏ trống = dev-cdn trên máy.
const envFile = resolve(__dirname, '../../.env')
if (existsSync(envFile)) process.loadEnvFile(envFile)
const cdnUrl = (process.env.ORO_CDN_URL || 'http://localhost:8080').replace(/\/+$/, '')

export default defineConfig({
  main: {
    resolve: { alias: sharedAlias },
    define: { __ORO_CDN_URL__: JSON.stringify(cdnUrl) }
  },
  preload: {
    resolve: { alias: sharedAlias }
  },
  renderer: {
    resolve: {
      alias: {
        ...sharedAlias,
        '@renderer': resolve(__dirname, 'src/renderer/src')
      }
    },
    plugins: [react(), tailwindcss()]
  }
})
