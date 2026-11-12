/**
 * Phần dùng chung giữa Worker (orostride.com) và server dev của Vite, để chạy local giống hệt trên mạng.
 */

export const CDN_URL = 'https://cdn.orostride.com'

/** Trang game và bài viết có đường dẫn đẹp (/games/<id>, /news/<id>) nhưng dùng chung một file HTML. */
export function rewritePath(pathname: string): string | null {
  if (/^\/games\/[a-z0-9][a-z0-9-]{1,48}\/?$/.test(pathname)) return '/game/'
  if (/^\/news\/[0-9a-f-]{36}\/?$/.test(pathname)) return '/article/'
  return null
}

/** /data/games.json, /data/news.json → catalog/*.json trên CDN (CMS sinh ra). */
export function catalogFile(pathname: string): string | null {
  const m = /^\/data\/(games|news)\.json$/.exec(pathname)
  return m ? `${CDN_URL}/catalog/${m[1]}.json` : null
}

export interface LauncherInfo {
  version: string
  /** Link tải thẳng file cài đặt trên CDN. */
  url: string
  size: number
  releaseDate?: string
}

/** Đọc launcher/latest.yml (do release:launcher hoặc CMS tạo) để biết bản cài mới nhất. */
export async function fetchLauncherInfo(): Promise<LauncherInfo | null> {
  const res = await fetch(`${CDN_URL}/launcher/latest.yml`, { headers: { 'cache-control': 'no-cache' } })
  if (!res.ok) return null
  const yml = await res.text()
  const field = (name: string): string | undefined =>
    yml
      .match(new RegExp(`^${name}:\\s*(.+)$`, 'm'))?.[1]
      ?.trim()
      .replace(/^['"]|['"]$/g, '')
  const version = field('version')
  const path = field('path')
  if (!version || !path) return null
  const size = Number(yml.match(/^\s+size:\s*(\d+)/m)?.[1] ?? 0)
  return { version, url: `${CDN_URL}/launcher/${encodeURIComponent(path)}`, size, releaseDate: field('releaseDate') }
}
