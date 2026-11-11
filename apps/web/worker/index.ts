import { fetchLauncherInfo, rewritePath } from './routes'

/**
 * orostride.com. File tĩnh do Cloudflare phục vụ trực tiếp; Worker này chỉ chạy cho các đường dẫn
 * trong run_worker_first (wrangler.jsonc), còn lại trả về file tĩnh như thường:
 * - /download          → chuyển tới bản cài launcher mới nhất trên CDN
 * - /api/launcher      → phiên bản, dung lượng bản cài (cho nút tải trên trang)
 * - /games/<id>, /news/<id> → trả trang game / trang bài viết (nội dung lấy từ Supabase trên trình duyệt)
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

    const target = rewritePath(url.pathname)
    if (target) {
      const res = await env.ASSETS.fetch(new Request(new URL(target, url), req))
      return new Response(res.body, { status: res.status, headers: res.headers })
    }

    return env.ASSETS.fetch(req)
  }
}
