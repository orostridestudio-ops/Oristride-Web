import { catalogFile, fetchLauncherInfo, rewritePath } from './routes'

/**
 * orostride.com. File tĩnh do Cloudflare phục vụ trực tiếp; Worker này chỉ chạy cho các đường dẫn
 * trong run_worker_first (wrangler.jsonc), còn lại trả về file tĩnh như thường:
 * - /download          → chuyển tới bản cài launcher mới nhất trên CDN
 * - /api/launcher      → phiên bản, dung lượng bản cài (cho nút tải trên trang)
 * - /data/games.json, /data/news.json → danh sách game / tin tức (catalog/*.json trên CDN, do CMS sinh ra)
 * - /games/<id>, /news/<id> → trả trang game / trang bài viết (nội dung đọc từ /data/*.json trên trình duyệt)
 */
interface Env {
  ASSETS: { fetch: (req: Request) => Promise<Response> }
}

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url)

    if (url.pathname === '/download' || url.pathname === '/api/launcher') {
      const info = await fetchLauncherInfo().catch(() => null)
      if (url.pathname === '/download') {
        return info ? Response.redirect(info.url, 302) : new Response('The launcher download is not available right now.', { status: 503 })
      }
      return Response.json(info, { status: info ? 200 : 503, headers: { 'cache-control': 'public, max-age=300' } })
    }

    const catalog = catalogFile(url.pathname)
    if (catalog) {
      // Cloudflare giữ bản sao 60 giây: CMS lưu xong thì tối đa 1 phút sau website thấy.
      const res = await fetch(catalog, { cf: { cacheTtl: 60, cacheEverything: true } } as RequestInit)
      if (!res.ok) return Response.json({ items: [] }, { status: res.status === 404 ? 200 : 502 })
      return new Response(res.body, {
        headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'public, max-age=60' }
      })
    }

    const target = rewritePath(url.pathname)
    if (target) {
      const res = await env.ASSETS.fetch(new Request(new URL(target, url), req))
      return new Response(res.body, { status: res.status, headers: res.headers })
    }

    return env.ASSETS.fetch(req)
  }
}
