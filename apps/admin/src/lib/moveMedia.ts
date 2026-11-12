import { supabase, type GameRow, type NewsRow } from './supabase'
import { uploadImage } from './upload'

/**
 * Chuyển ảnh cũ từ Supabase Storage (gói miễn phí chỉ ~5 GB băng thông/tháng) sang CDN (R2, không tính băng thông):
 * tải từng ảnh về trình duyệt → nén WebP → upload lên CDN → ghi link mới vào game / tin tức.
 * Ảnh cũ trên Supabase được giữ nguyên (không ai tải nữa thì không tốn băng thông); xoá sau cũng được.
 * Chạy lại nhiều lần không sao: ảnh đã chuyển thì bỏ qua.
 */

const SUPABASE_MEDIA = '/storage/v1/object/public/media/'
const isOld = (u: string | null | undefined): u is string => !!u && u.includes(SUPABASE_MEDIA)
const URL_IN_HTML = /https?:\/\/[^\s"'<>]+\/storage\/v1\/object\/public\/media\/[^\s"'<>]+/g

export interface MoveScan {
  games: GameRow[]
  news: NewsRow[]
  /** Số ảnh còn nằm trên Supabase. */
  count: number
}

function gameUrls(g: GameRow): string[] {
  return [g.cover_url, g.banner_url, g.icon_url, ...(g.screenshots ?? [])].filter(isOld)
}
function newsUrls(n: NewsRow): string[] {
  return [n.image_url, ...(n.body_html.match(URL_IN_HTML) ?? [])].filter(isOld)
}

export async function scanOldMedia(): Promise<MoveScan> {
  const [g, n] = await Promise.all([supabase.from('games').select('*'), supabase.from('news').select('*')])
  if (g.error) throw new Error(g.error.message)
  if (n.error) throw new Error(n.error.message)
  const games = ((g.data ?? []) as GameRow[]).filter((x) => gameUrls(x).length)
  const news = ((n.data ?? []) as NewsRow[]).filter((x) => newsUrls(x).length)
  const count = new Set([...games.flatMap(gameUrls), ...news.flatMap(newsUrls)]).size
  return { games, news, count }
}

/** Thư mục cũ trong bucket (games/<id>/…, news) → thư mục trên CDN. */
function folderOf(url: string): string {
  const path = decodeURIComponent(url.slice(url.indexOf(SUPABASE_MEDIA) + SUPABASE_MEDIA.length).split('?')[0]!)
  const parts = path.split('/').slice(0, -1).filter((p) => !/^\d+$/.test(p)) // bỏ năm/tháng
  const folder = parts.join('/').toLowerCase()
  return /^[a-z0-9][a-z0-9_-]*(\/[a-z0-9][a-z0-9_-]*){0,3}$/.test(folder) ? folder : 'misc'
}

export async function moveOldMedia(scan: MoveScan, onProgress: (done: number, total: number) => void): Promise<number> {
  const moved = new Map<string, string>()
  let done = 0
  const move = async (url: string): Promise<string> => {
    const hit = moved.get(url)
    if (hit) return hit
    const res = await fetch(url)
    if (!res.ok) throw new Error(`Could not download ${url} (${res.status})`)
    const next = await uploadImage(await res.blob(), folderOf(url))
    moved.set(url, next)
    onProgress(++done, scan.count)
    return next
  }
  const swap = async (u: string | null): Promise<string | null> => (isOld(u) ? move(u) : u)

  for (const g of scan.games) {
    const patch = {
      cover_url: await swap(g.cover_url),
      banner_url: await swap(g.banner_url),
      screenshots: await Promise.all((g.screenshots ?? []).map(async (u) => (await swap(u))!)),
      ...('icon_url' in g ? { icon_url: await swap(g.icon_url ?? null) } : {})
    }
    const { error } = await supabase.from('games').update(patch).eq('id', g.id)
    if (error) throw new Error(`${g.title}: ${error.message}`)
  }
  for (const n of scan.news) {
    let body = n.body_html
    for (const u of new Set(n.body_html.match(URL_IN_HTML) ?? [])) if (isOld(u)) body = body.split(u).join(await move(u))
    const { error } = await supabase
      .from('news')
      .update({ image_url: await swap(n.image_url), body_html: body })
      .eq('id', n.id)
    if (error) throw new Error(`${n.title}: ${error.message}`)
  }
  return done
}
