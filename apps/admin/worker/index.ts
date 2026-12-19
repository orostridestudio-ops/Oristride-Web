/**
 * Orostride CMS trên Cloudflare: phục vụ giao diện CMS (thư mục dist) và API /api/* cho game, tin tức, ảnh.
 *
 * - Ghi vào R2 qua binding BUCKET (không cần key R2; trình duyệt không bao giờ thấy quyền ghi).
 * - Đăng nhập do Cloudflare Access làm (chặn trước admin.orostride.com); Worker kiểm tra lại JWT của Access.
 * - Game và tin tức lưu ở bucket riêng CMS (games/<id>.json, news/<uuid>.json); mỗi lần lưu, Worker sinh lại
 *   catalog/games.json + catalog/news.json trên CDN cho website orostride.com (packages/shared/src/content.ts).
 */
import {
  CATALOG_GAMES_KEY,
  CATALOG_NEWS_KEY,
  GAME_ID_RE,
  GAME_PLATFORMS,
  GAME_STATUSES,
  MAX_GAME_LINKS,
  buildCatalog,
  isVideoFileUrl,
  parseItchEmbed,
  type GameEmbed,
  youtubeId,
  type GameLink,
  type GamePlatform,
  type GameStatus,
  type CatalogFile,
  type GameRecord,
  type NewsRecord
} from '../../../packages/shared/src/content'

interface Env {
  /** Bucket công khai (cdn.orostride.com): ảnh, catalog/*.json. */
  BUCKET: R2Bucket
  /** Bucket riêng tư: nội dung CMS (cả nháp). Không bao giờ public. */
  CMS: R2Bucket
  ASSETS: Fetcher
  /** Cloudflare Access: tên miền team (ví dụ orostride.cloudflareaccess.com) và Application Audience (AUD) tag. */
  ACCESS_TEAM_DOMAIN?: string
  ACCESS_AUD?: string
  /** Địa chỉ công khai của bucket (ảnh trả về cho CMS): https://cdn.orostride.com; chạy trên máy: http://localhost:8787. */
  CDN_URL: string
}

const CACHE_IMMUTABLE = 'public, max-age=31536000, immutable'
/**
 * catalog/*.json: Cloudflare giữ bản sao 60 giây (s-maxage, nhờ Cache Rule "Cache catalog JSON" trên orostride.com),
 * trình duyệt luôn hỏi lại (max-age=0). Bao nhiêu người xem thì R2 cũng chỉ bị đọc khoảng mỗi phút một lần.
 */
const CACHE_CATALOG = 'public, max-age=0, s-maxage=60'

class HttpError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly extra?: Record<string, unknown>
  ) {
    super(message)
  }
}

const json = (data: unknown, status = 200): Response =>
  new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }
  })

// ---------- Xác thực (Cloudflare Access) ----------
// Cloudflare Access chặn admin.orostride.com: chỉ email được cho phép mới tới được Worker, kèm JWT do Access ký.
// Worker vẫn kiểm tra chữ ký JWT (phòng ai đó gọi thẳng Worker mà không qua Access).

const isLocal = (env: Env): boolean => /^http:\/\/localhost/.test(env.CDN_URL)

function b64urlBytes(s: string): Uint8Array {
  const b = atob(s.replace(/-/g, '+').replace(/_/g, '/').padEnd(s.length + ((4 - (s.length % 4)) % 4), '='))
  return Uint8Array.from(b, (c) => c.charCodeAt(0))
}
const b64urlJson = <T>(s: string): T => JSON.parse(new TextDecoder().decode(b64urlBytes(s))) as T

/** Khoá công khai của Access (đổi định kỳ): giữ trong isolate 1 giờ, gặp kid lạ thì tải lại. */
let accessKeys: { keys: Map<string, CryptoKey>; until: number } | null = null

async function accessKey(team: string, kid: string): Promise<CryptoKey | undefined> {
  if (!accessKeys || accessKeys.until < Date.now() || !accessKeys.keys.has(kid)) {
    const res = await fetch(`https://${team}/cdn-cgi/access/certs`)
    if (!res.ok) throw new HttpError(502, `Could not load Cloudflare Access keys (${res.status}).`)
    const { keys } = (await res.json()) as { keys: (JsonWebKey & { kid: string })[] }
    const map = new Map<string, CryptoKey>()
    for (const k of keys) {
      map.set(k.kid, await crypto.subtle.importKey('jwk', k, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']))
    }
    accessKeys = { keys: map, until: Date.now() + 3_600_000 }
  }
  return accessKeys.keys.get(kid)
}

function cookie(req: Request, name: string): string | null {
  for (const part of (req.headers.get('cookie') ?? '').split(';')) {
    const [k, ...v] = part.trim().split('=')
    if (k === name) return v.join('=')
  }
  return null
}

/** Trả về email người dùng CMS. Chạy trên máy (CDN_URL localhost) thì bỏ qua kiểm tra. */
async function requireAdmin(req: Request, env: Env): Promise<string> {
  if (isLocal(env)) return 'dev@localhost'
  const team = env.ACCESS_TEAM_DOMAIN?.replace(/^https?:\/\//, '').replace(/\/$/, '')
  if (!team || !env.ACCESS_AUD) {
    throw new HttpError(500, 'Cloudflare Access is not set up yet: set ACCESS_TEAM_DOMAIN and ACCESS_AUD in wrangler.jsonc.')
  }
  const token = req.headers.get('cf-access-jwt-assertion') ?? cookie(req, 'CF_Authorization')
  if (!token) throw new HttpError(401, 'Not signed in. Reload the page to sign in again.')
  const [h, p, sig] = token.split('.')
  if (!h || !p || !sig) throw new HttpError(401, 'Invalid sign-in token. Reload the page to sign in again.')
  let header: { kid?: string; alg?: string }
  let payload: { aud?: string | string[]; exp?: number; iss?: string; email?: string }
  try {
    header = b64urlJson(h)
    payload = b64urlJson(p)
  } catch {
    throw new HttpError(401, 'Invalid sign-in token. Reload the page to sign in again.')
  }
  const key = header.kid ? await accessKey(team, header.kid) : undefined
  const valid =
    !!key &&
    header.alg === 'RS256' &&
    (await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, b64urlBytes(sig), new TextEncoder().encode(`${h}.${p}`)))
  const aud = Array.isArray(payload.aud) ? payload.aud : [payload.aud]
  if (!valid || !aud.includes(env.ACCESS_AUD) || payload.iss !== `https://${team}`) {
    throw new HttpError(401, 'Invalid sign-in token. Reload the page to sign in again.')
  }
  if (!payload.exp || payload.exp * 1000 < Date.now()) throw new HttpError(401, 'Your session expired. Reload the page to sign in again.')
  return payload.email ?? 'unknown'
}

// ---------- Tiện ích ----------

function gameIdOf(raw: string): string {
  if (!GAME_ID_RE.test(raw)) throw new HttpError(400, 'Invalid game id.')
  return raw
}

async function readJson<T>(req: Request): Promise<T> {
  try {
    return (await req.json()) as T
  } catch {
    throw new HttpError(400, 'Request body must be JSON.')
  }
}

/** Body của request → stream có độ dài cố định (R2 cần biết trước kích thước). */
function bodyStream(req: Request): ReadableStream {
  const length = Number(req.headers.get('content-length'))
  if (!req.body || !Number.isFinite(length) || length < 0) throw new HttpError(411, 'Content-Length is required.')
  const fixed = new FixedLengthStream(length)
  void req.body.pipeTo(fixed.writable).catch(() => {})
  return fixed.readable
}

/** Mọi object có tiền tố (tự lật trang). */
async function listAll(env: Env, prefix: string, include?: ('customMetadata' | 'httpMetadata')[]): Promise<R2Object[]> {
  const out: R2Object[] = []
  let cursor: string | undefined
  do {
    const page = await env.BUCKET.list({ prefix, cursor, include })
    out.push(...page.objects)
    cursor = page.truncated ? page.cursor : undefined
  } while (cursor)
  return out
}

async function deleteKeys(env: Env, keys: string[]): Promise<void> {
  for (let i = 0; i < keys.length; i += 1000) await env.BUCKET.delete(keys.slice(i, i + 1000))
}

// ---------- Ảnh (cover, banner, screenshot, ảnh trong bài viết) ----------
// Lưu ở R2 dưới media/… và phục vụ qua cdn.orostride.com: không tính tiền băng thông, Cloudflare cache tại chỗ.
// Tên file ngẫu nhiên (không bao giờ ghi đè) → cache vĩnh viễn được.

const MEDIA_MAX = 10 * 1024 * 1024
const MEDIA_TYPES: Record<string, string> = { 'image/webp': 'webp', 'image/png': 'png', 'image/jpeg': 'jpg', 'image/gif': 'gif' }
const MEDIA_FOLDER_RE = /^[a-z0-9][a-z0-9_-]{0,48}(\/[a-z0-9][a-z0-9_-]{0,48}){0,3}$/

async function uploadMedia(req: Request, env: Env, url: URL): Promise<Response> {
  const type = (req.headers.get('content-type') ?? '').split(';')[0]!.trim()
  const ext = MEDIA_TYPES[type]
  if (!ext) throw new HttpError(415, 'Only WEBP, PNG, JPG or GIF images are allowed.')
  const size = Number(req.headers.get('content-length') ?? 0)
  if (!size || size > MEDIA_MAX) throw new HttpError(413, 'Image must be between 1 byte and 10 MB.')
  const folder = url.searchParams.get('folder') ?? 'misc'
  if (!MEDIA_FOLDER_RE.test(folder)) throw new HttpError(400, 'Invalid folder.')
  const now = new Date()
  const key = `media/${folder}/${now.getUTCFullYear()}/${String(now.getUTCMonth() + 1).padStart(2, '0')}/${crypto.randomUUID()}.${ext}`
  await env.BUCKET.put(key, bodyStream(req), { httpMetadata: { contentType: type, cacheControl: CACHE_IMMUTABLE } })
  return json({ key, url: `${env.CDN_URL.replace(/\/$/, '')}/${key}` })
}

/** Thư viện ảnh: mọi ảnh trong media/, mới nhất trước — CMS cho chọn lại ảnh đã upload thay vì upload lại. */
async function listMedia(env: Env): Promise<Response> {
  const base = env.CDN_URL.replace(/\/$/, '')
  const items = (await listAll(env, 'media/'))
    .filter((o) => /\.(webp|png|jpe?g|gif)$/i.test(o.key))
    .sort((x, y) => y.uploaded.getTime() - x.uploaded.getTime())
    .map((o) => ({ url: `${base}/${o.key}`, key: o.key, size: o.size, uploaded: o.uploaded.toISOString() }))
  return json({ items })
}

/** Xoá ảnh theo link (chỉ ảnh của chính kho này, trong media/). Link lạ thì bỏ qua. */
async function deleteMedia(env: Env, body: { urls?: string[] }): Promise<Response> {
  const prefix = `${env.CDN_URL.replace(/\/$/, '')}/`
  const keys = (body.urls ?? [])
    .filter((u) => typeof u === 'string' && u.startsWith(prefix))
    .map((u) => decodeURIComponent(u.slice(prefix.length).split('?')[0]!))
    .filter((k) => k.startsWith('media/') && !k.includes('..'))
  if (keys.length) await deleteKeys(env, keys)
  return json({ deleted: keys.length })
}

/**
 * Dọn ảnh không còn dùng: mọi ảnh trong media/ không có trong `used` (link ảnh mà CMS đọc được từ game + tin tức).
 * Xoá ngay, kể cả ảnh vừa upload: ảnh đã upload mà chưa bấm Save ở tab khác cũng bị xoá — CMS báo trước điều này.
 * dryRun: chỉ đếm, không xoá — CMS hiện con số cho người dùng xác nhận trước.
 */
async function cleanupMedia(env: Env, body: { used?: unknown; dryRun?: boolean }): Promise<Response> {
  if (!Array.isArray(body.used)) throw new HttpError(400, 'Missing list of images in use.')
  const prefix = `${env.CDN_URL.replace(/\/$/, '')}/`
  const usedKeys = new Set(
    body.used
      .filter((u): u is string => typeof u === 'string' && u.startsWith(prefix))
      .map((u) => decodeURIComponent(u.slice(prefix.length).split('?')[0]!))
  )
  const doomed: string[] = []
  let freedBytes = 0
  let inUse = 0
  for (const o of await listAll(env, 'media/')) {
    if (usedKeys.has(o.key)) {
      inUse++
      continue
    }
    doomed.push(o.key)
    freedBytes += o.size
  }
  if (!body.dryRun) await deleteKeys(env, doomed)
  return json({ unused: doomed.length, freedBytes, inUse, deleted: body.dryRun ? 0 : doomed.length })
}

/** Chỉ dùng khi chạy trên máy (CDN_URL = localhost): trả ảnh (media/) và catalog/*.json như cdn.orostride.com. */
async function serveMedia(env: Env, key: string): Promise<Response> {
  const obj = /^(media|catalog)\//.test(key) && !key.includes('..') ? await env.BUCKET.get(key) : null
  if (!obj) return new Response('Not found', { status: 404 })
  const headers = new Headers()
  obj.writeHttpMetadata(headers)
  return new Response(obj.body, { headers })
}

// ---------- Nội dung: game và tin tức ----------
// Bản đầy đủ ở bucket CMS (riêng tư); mỗi lần ghi → sinh lại catalog/*.json công khai.
// updated_at làm "phiên bản": lưu đè bản đã bị tab / người khác sửa sau khi mình mở → 409.

const gameRecordKey = (id: string): string => `games/${id}.json`
const newsRecordKey = (id: string): string => `news/${id}.json`
const CMS_STATE_KEY = 'state.json'
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/
const ACCENT_RE = /^#[0-9a-fA-F]{6}$/
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/

async function readRecord<T>(env: Env, key: string): Promise<T | null> {
  const obj = await env.CMS.get(key)
  return obj ? ((await obj.json()) as T) : null
}

async function readRecords<T>(env: Env, prefix: string): Promise<T[]> {
  const keys: string[] = []
  let cursor: string | undefined
  do {
    const page = await env.CMS.list({ prefix, cursor })
    keys.push(...page.objects.map((o) => o.key).filter((k) => k.endsWith('.json')))
    cursor = page.truncated ? page.cursor : undefined
  } while (cursor)
  const out: T[] = []
  for (let i = 0; i < keys.length; i += 25) {
    const batch = await Promise.all(keys.slice(i, i + 25).map((k) => readRecord<T>(env, k)))
    for (const x of batch) if (x !== null) out.push(x)
  }
  return out
}

const writeRecord = (env: Env, key: string, data: unknown): Promise<R2Object> =>
  env.CMS.put(key, JSON.stringify(data, null, 2) + '\n', { httpMetadata: { contentType: 'application/json; charset=utf-8' } })

const putPublicJson = (env: Env, key: string, data: unknown): Promise<R2Object> =>
  env.BUCKET.put(key, JSON.stringify(data), { httpMetadata: { contentType: 'application/json; charset=utf-8', cacheControl: CACHE_CATALOG } })

/** Sinh lại catalog/games.json + catalog/news.json từ toàn bộ nội dung CMS. */
async function publishCatalog(env: Env): Promise<void> {
  const [games, news] = await Promise.all([readRecords<GameRecord>(env, 'games/'), readRecords<NewsRecord>(env, 'news/')])
  const built = buildCatalog(games, news)
  const generatedAt = new Date().toISOString()
  await Promise.all([
    putPublicJson(env, CATALOG_GAMES_KEY, { generatedAt, items: built.games } satisfies CatalogFile<unknown>),
    putPublicJson(env, CATALOG_NEWS_KEY, { generatedAt, items: built.news } satisfies CatalogFile<unknown>),
    writeRecord(env, CMS_STATE_KEY, { generatedAt, nextScheduled: built.nextScheduled })
  ])
}

/** Cron (15 phút): tin hẹn giờ vừa tới giờ đăng → sinh lại catalog. */
async function publishScheduled(env: Env): Promise<void> {
  const state = await readRecord<{ nextScheduled: string | null }>(env, CMS_STATE_KEY)
  if (state?.nextScheduled && Date.parse(state.nextScheduled) <= Date.now()) await publishCatalog(env)
}

const str = (v: unknown, max = 100_000): string => (typeof v === 'string' ? v.slice(0, max) : '')
const strOrNull = (v: unknown): string | null => (typeof v === 'string' && v.trim() ? v.trim() : null)
const strList = (v: unknown): string[] =>
  Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string' && x.trim() !== '').map((x) => x.trim()) : []

function cleanLinks(v: unknown): GameLink[] {
  if (!Array.isArray(v)) return []
  const out: GameLink[] = []
  for (const x of v.slice(0, MAX_GAME_LINKS)) {
    const url = strOrNull((x as GameLink | null)?.url)
    if (!url) continue
    if (!/^https:\/\/\S+$/i.test(url)) throw new HttpError(400, `Store link must start with https:// (${url.slice(0, 60)})`)
    out.push({ url, label: str((x as GameLink).label, 60).trim() || 'Get the game' })
  }
  return out
}

function cleanTrailer(v: unknown): string | null {
  const u = strOrNull(v)
  if (u && !youtubeId(u) && !isVideoFileUrl(u)) throw new HttpError(400, 'Trailer must be a YouTube link or an https link to an .mp4 / .webm file.')
  return u
}

function cleanEmbed(v: unknown): GameEmbed | null {
  if (!v || typeof v !== 'object') return null
  const e = v as Partial<GameEmbed>
  const parsed = parseItchEmbed(str(e.url, 500), { width: Number(e.width) || 960, height: Number(e.height) || 600 })
  if (!parsed) throw new HttpError(400, 'Play embed must be an itch.io embed link (https://itch.io/embed-upload/…).')
  return parsed
}

function cleanGame(id: string, b: Partial<GameRecord>): GameRecord {
  const title = str(b.title, 200).trim()
  if (!title) throw new HttpError(400, 'Title is required.')
  const accent = str(b.accent, 7)
  if (accent && !ACCENT_RE.test(accent)) throw new HttpError(400, 'Accent must be a color like #d64535.')
  const release = strOrNull(b.release_date)
  if (release && !DATE_RE.test(release)) throw new HttpError(400, 'Release date must look like 2026-12-31.')
  return {
    id,
    title,
    tagline: str(b.tagline, 500).trim(),
    description: str(b.description),
    how_to_play: str(b.how_to_play),
    developer: str(b.developer, 200).trim() || 'Orostride Studio',
    accent: accent || '#d64535',
    cover_url: strOrNull(b.cover_url),
    banner_url: strOrNull(b.banner_url),
    icon_url: strOrNull(b.icon_url),
    tags: strList(b.tags),
    featured: b.featured === true,
    sort_order: Number.isFinite(Number(b.sort_order)) ? Math.round(Number(b.sort_order)) : 100,
    published: b.published === true,
    screenshots: strList(b.screenshots),
    release_date: release,
    requirements: str(b.requirements, 10_000),
    links: cleanLinks(b.links),
    status: typeof b.status === 'string' && Object.hasOwn(GAME_STATUSES, b.status) ? (b.status as GameStatus) : null,
    platforms: strList(b.platforms).filter((p): p is GamePlatform => Object.hasOwn(GAME_PLATFORMS, p)),
    trailer_url: cleanTrailer(b.trailer_url),
    embed: cleanEmbed(b.embed),
    updated_at: new Date().toISOString()
  }
}

function cleanNews(id: string, b: Partial<NewsRecord>): NewsRecord {
  const title = str(b.title, 300).trim()
  if (!title) throw new HttpError(400, 'Title is required.')
  const at = str(b.published_at, 40)
  if (!at || Number.isNaN(Date.parse(at))) throw new HttpError(400, 'Publish date is not valid.')
  const gameId = strOrNull(b.game_id)
  if (gameId && !GAME_ID_RE.test(gameId)) throw new HttpError(400, 'Invalid game id.')
  return {
    id,
    game_id: gameId,
    title,
    summary: str(b.summary, 2000).trim(),
    body_html: str(b.body_html, 1_000_000),
    image_url: strOrNull(b.image_url),
    url: strOrNull(b.url),
    published: b.published === true,
    published_at: new Date(at).toISOString(),
    updated_at: new Date().toISOString()
  }
}

/** expected: updated_at của bản người dùng đã mở; null = đang tạo mới. */
function checkVersion(existing: { updated_at: string } | null, expected: unknown, what: string): void {
  if (expected === null || expected === undefined) {
    if (existing) throw new HttpError(409, `A ${what} with this id already exists.`)
    return
  }
  if (!existing) throw new HttpError(404, `This ${what} was deleted in another tab.`)
  if (existing.updated_at !== expected) {
    throw new HttpError(
      409,
      `This ${what} was changed in another tab or by someone else. Reload the page to see the latest version, then make your changes again.`
    )
  }
}

async function contentApi(req: Request, env: Env, kind: string | undefined, rawId: string | undefined): Promise<Response> {
  const m = req.method
  if (kind === 'games') {
    if (!rawId) {
      if (m === 'GET') return json(await readRecords<GameRecord>(env, 'games/'))
      throw new HttpError(405, 'Method not allowed')
    }
    const id = gameIdOf(rawId)
    const key = gameRecordKey(id)
    if (m === 'GET') {
      const g = await readRecord<GameRecord>(env, key)
      if (!g) throw new HttpError(404, 'Game not found.')
      return json(g)
    }
    if (m === 'PUT') {
      const body = await readJson<{ record?: Partial<GameRecord>; expectedUpdatedAt?: string | null }>(req)
      checkVersion(await readRecord<GameRecord>(env, key), body.expectedUpdatedAt, 'game')
      const record = cleanGame(id, body.record ?? {})
      await writeRecord(env, key, record)
      await publishCatalog(env)
      return json(record)
    }
    if (m === 'DELETE') {
      if (!(await env.CMS.head(key))) throw new HttpError(404, 'Game not found.')
      // Xoá game kèm tin tức của game đó (giống delete_game cũ).
      const news = (await readRecords<NewsRecord>(env, 'news/')).filter((n) => n.game_id === id)
      await env.CMS.delete([key, ...news.map((n) => newsRecordKey(n.id))])
      await publishCatalog(env)
      return json({ ok: true, deletedNews: news.length })
    }
  }
  if (kind === 'news') {
    if (!rawId) {
      if (m === 'GET') return json(await readRecords<NewsRecord>(env, 'news/'))
      if (m === 'POST') {
        const body = await readJson<{ record?: Partial<NewsRecord> }>(req)
        const record = cleanNews(crypto.randomUUID(), body.record ?? {})
        await writeRecord(env, newsRecordKey(record.id), record)
        await publishCatalog(env)
        return json(record)
      }
      throw new HttpError(405, 'Method not allowed')
    }
    if (!UUID_RE.test(rawId)) throw new HttpError(400, 'Invalid news id.')
    const key = newsRecordKey(rawId)
    if (m === 'GET') {
      const n = await readRecord<NewsRecord>(env, key)
      if (!n) throw new HttpError(404, 'News post not found.')
      return json(n)
    }
    if (m === 'PUT') {
      const body = await readJson<{ record?: Partial<NewsRecord>; expectedUpdatedAt?: string }>(req)
      // Tin luôn đã tồn tại khi PUT (tạo mới dùng POST), nên thiếu expectedUpdatedAt = không kiểm được → từ chối.
      checkVersion(await readRecord<NewsRecord>(env, key), body.expectedUpdatedAt ?? '', 'news post')
      const record = cleanNews(rawId, body.record ?? {})
      await writeRecord(env, key, record)
      await publishCatalog(env)
      return json(record)
    }
    if (m === 'DELETE') {
      await env.CMS.delete(key)
      await publishCatalog(env)
      return json({ ok: true })
    }
  }
  // Sinh lại catalog/*.json bằng tay (script chuyển dữ liệu gọi sau khi ghi nội dung).
  if (kind === 'publish' && m === 'POST') {
    await publishCatalog(env)
    return json({ ok: true })
  }
  throw new HttpError(404, 'Not found')
}

// ---------- Router ----------

async function api(req: Request, env: Env, path: string[]): Promise<Response> {
  const email = await requireAdmin(req, env)
  const [area, id, sub, ...rest] = path
  const m = req.method

  if (area === 'media' && !id) {
    if (m === 'GET') return listMedia(env)
    if (m === 'PUT') return uploadMedia(req, env, new URL(req.url))
    if (m === 'DELETE') return deleteMedia(env, await readJson(req))
  }
  if (area === 'media' && id === 'cleanup' && m === 'POST') return cleanupMedia(env, await readJson(req))
  if (area === 'content') return contentApi(req, env, id, sub)
  if (area === 'me' && m === 'GET') return json({ email })
  throw new HttpError(404, 'Not found')
}

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url)
    if (/^\/(media|catalog)\//.test(url.pathname) && isLocal(env)) return serveMedia(env, url.pathname.slice(1))
    if (!url.pathname.startsWith('/api/')) return env.ASSETS.fetch(req)
    try {
      return await api(req, env, url.pathname.slice(5).split('/').filter(Boolean))
    } catch (err) {
      if (err instanceof HttpError) return json({ error: err.message, ...err.extra }, err.status)
      console.error(err)
      return json({ error: `Server error: ${(err as Error).message}` }, 500)
    }
  },

  /** Cron trong wrangler.jsonc: đăng tin hẹn giờ khi tới giờ. */
  async scheduled(_event, env, ctx): Promise<void> {
    ctx.waitUntil(publishScheduled(env))
  }
} satisfies ExportedHandler<Env>
