import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { defineConfig, type Plugin } from 'vite'
import { catalogFile, fetchLauncherInfo, rewritePath } from './worker/routes'

const root = import.meta.dirname
const page = (rel: string): string => resolve(root, rel)

/** Chèn phần dùng chung vào trang: <!-- @header -->, <!-- @footer -->, <!-- @launcher --> (file trong partials/). */
function partials(): Plugin {
  return {
    name: 'oro-partials',
    transformIndexHtml(html) {
      return html.replace(/<!--\s*@(\w+)\s*-->/g, (_, name: string) => readFileSync(resolve(root, `partials/${name}.html`), 'utf8'))
    }
  }
}

/** Khi chạy local: làm giống worker/index.ts (/games/<id>, /news/<id>, /download, /api/launcher, /data/*.json). */
function workerRoutes(): Plugin {
  return {
    name: 'oro-worker-routes',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const url = new URL(req.url ?? '/', 'http://localhost')
        if (url.pathname === '/download' || url.pathname === '/api/launcher') {
          const info = await fetchLauncherInfo().catch(() => null)
          if (url.pathname === '/download' && info) {
            res.writeHead(302, { location: info.url }).end()
          } else {
            res.writeHead(info ? 200 : 503, { 'content-type': 'application/json' }).end(JSON.stringify(info))
          }
          return
        }
        // Dữ liệu: ORO_WEB_DATA_URL (ví dụ http://localhost:8787 khi chạy CMS trên máy) hoặc cdn.orostride.com.
        const catalog = catalogFile(url.pathname)
        if (catalog) {
          const local = process.env.ORO_WEB_DATA_URL?.replace(/\/$/, '')
          const from = local ? catalog.replace(/^https:\/\/cdn\.orostride\.com/, local) : catalog
          const r = await fetch(from).catch(() => null)
          res.writeHead(200, { 'content-type': 'application/json' }).end(r?.ok ? await r.text() : '{"items":[]}')
          return
        }
        const target = rewritePath(url.pathname)
        if (target) req.url = target + 'index.html'
        next()
      })
    }
  }
}

// Nhiều trang tĩnh: mỗi trang là một file HTML, build ra đúng đường dẫn tương ứng.
export default defineConfig({
  plugins: [partials(), workerRoutes()],
  build: {
    rollupOptions: {
      input: {
        home: page('index.html'),
        games: page('games/index.html'),
        game: page('game/index.html'),
        news: page('news/index.html'),
        article: page('article/index.html'),
        privacy: page('privacy/index.html'),
        terms: page('terms/index.html')
      }
    }
  }
})
