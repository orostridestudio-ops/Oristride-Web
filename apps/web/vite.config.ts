import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { defineConfig, type Plugin } from 'vite'

const root = import.meta.dirname
const page = (rel: string): string => resolve(root, rel)

/** Chèn phần dùng chung vào trang: partials/head.html trước </head>; <!-- @header -->, <!-- @footer -->… (file trong partials/). */
function partials(): Plugin {
  return {
    name: 'oro-partials',
    transformIndexHtml(html) {
      return html
        .replace('</head>', () => `${readFileSync(resolve(root, 'partials/head.html'), 'utf8')}  </head>`)
        .replace(/<!--\s*@(\w+)\s*-->/g, (_, name: string) => readFileSync(resolve(root, `partials/${name}.html`), 'utf8'))
    }
  }
}

/** Khi chạy dev, /cdn/* chuyển tới ORO_WEB_DATA_URL (ví dụ http://localhost:8787 khi chạy CMS trên máy) hoặc cdn.orostride.com. */
const dataUrl = (process.env.ORO_WEB_DATA_URL || 'https://cdn.orostride.com').replace(/\/$/, '')

// Web tĩnh nhiều trang: mỗi trang là một file HTML, build ra đúng đường dẫn tương ứng.
export default defineConfig({
  plugins: [partials()],
  server: {
    proxy: { '/cdn': { target: dataUrl, changeOrigin: true, rewrite: (p) => p.replace(/^\/cdn/, '') } }
  },
  build: {
    rollupOptions: {
      input: {
        home: page('index.html'),
        game: page('game/index.html'),
        news: page('news/index.html'),
        about: page('about/index.html'),
        article: page('article/index.html'),
        privacy: page('privacy/index.html'),
        tinyMotionPrivacy: page('tiny-motion/privacy/index.html'),
        terms: page('terms/index.html')
      }
    }
  }
})
