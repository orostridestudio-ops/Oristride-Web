import { resolve } from 'node:path'
import { defineConfig } from 'vite'

// Nhiều trang tĩnh: mỗi trang là một file HTML, build ra đúng đường dẫn tương ứng.
export default defineConfig({
  build: {
    rollupOptions: {
      input: {
        home: resolve(import.meta.dirname, 'index.html'),
        confirmed: resolve(import.meta.dirname, 'account/confirmed/index.html'),
        reset: resolve(import.meta.dirname, 'account/reset/index.html'),
        privacy: resolve(import.meta.dirname, 'privacy/index.html'),
        terms: resolve(import.meta.dirname, 'terms/index.html')
      }
    }
  }
})
