/**
 * dev-cdn: server file tĩnh đóng vai Cloudflare R2 khi phát triển.
 *
 *   npm run cdn                         # phục vụ thư mục .dev-cdn ở cổng 8080
 *   npm run cdn -- --throttle 5mb       # giới hạn tốc độ mỗi kết nối (test tiến trình / tạm dừng)
 *   npm run cdn -- --port 9000 --root D:\cdn
 *
 * Hỗ trợ GET/HEAD và header Range (206 Partial Content) để launcher tải tiếp khi bị ngắt.
 */
import { createReadStream } from 'node:fs'
import { stat } from 'node:fs/promises'
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http'
import { extname, resolve, sep } from 'node:path'
import { Transform, type TransformCallback } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { parseArgs } from 'node:util'

const REPO_ROOT = resolve(import.meta.dirname, '../../..')

const { values: args } = parseArgs({
  options: {
    port: { type: 'string', default: process.env.DEV_CDN_PORT ?? '8080' },
    root: { type: 'string', default: process.env.DEV_CDN_ROOT ?? resolve(REPO_ROOT, '.dev-cdn') },
    throttle: { type: 'string' },
    quiet: { type: 'boolean', default: false }
  }
})

const port = Number(args.port)
const root = resolve(args.root!)
const throttleBps = args.throttle ? parseSize(args.throttle) : 0

const MIME: Record<string, string> = {
  '.json': 'application/json; charset=utf-8',
  '.yml': 'text/yaml; charset=utf-8',
  '.yaml': 'text/yaml; charset=utf-8',
  '.exe': 'application/vnd.microsoft.portable-executable',
  '.blockmap': 'application/octet-stream'
}

function parseSize(text: string): number {
  const m = /^(\d+(?:\.\d+)?)\s*(b|kb|mb|gb)?$/i.exec(text.trim())
  if (!m) throw new Error(`Không hiểu kích thước "${text}" (ví dụ: 500kb, 5mb)`)
  const mult = { b: 1, kb: 1024, mb: 1024 ** 2, gb: 1024 ** 3 }[(m[2] ?? 'b').toLowerCase() as 'b']
  return Math.floor(Number(m[1]) * mult)
}

/** Giới hạn tốc độ đơn giản: chia nhỏ chunk và chờ cho đủ thời gian. */
class Throttle extends Transform {
  private readonly bps: number
  private readonly started = Date.now()
  private sent = 0
  constructor(bps: number) {
    super()
    this.bps = bps
  }
  _transform(chunk: Buffer, _enc: BufferEncoding, done: TransformCallback): void {
    void this.pump(chunk).then(() => done(), done)
  }
  private async pump(chunk: Buffer): Promise<void> {
    const slice = Math.max(1024, Math.floor(this.bps / 20))
    for (let i = 0; i < chunk.length; i += slice) {
      const part = chunk.subarray(i, i + slice)
      this.sent += part.length
      const wait = (this.sent / this.bps) * 1000 - (Date.now() - this.started)
      if (wait > 0) await new Promise((r) => setTimeout(r, wait))
      this.push(part)
    }
  }
}

/** Phân tích header Range dạng một khoảng: bytes=a-b | bytes=a- | bytes=-n */
function parseRange(header: string, size: number): { start: number; end: number } | 'invalid' {
  const m = /^bytes=(\d*)-(\d*)$/.exec(header.trim())
  if (!m || (m[1] === '' && m[2] === '')) return 'invalid'
  let start: number
  let end: number
  if (m[1] === '') {
    const suffix = Number(m[2])
    if (suffix === 0) return 'invalid'
    start = Math.max(0, size - suffix)
    end = size - 1
  } else {
    start = Number(m[1])
    end = m[2] === '' ? size - 1 : Math.min(Number(m[2]), size - 1)
  }
  if (start >= size || start > end) return 'invalid'
  return { start, end }
}

async function handle(req: IncomingMessage, res: ServerResponse): Promise<number> {
  res.setHeader('Access-Control-Allow-Origin', '*')
  res.setHeader('Access-Control-Expose-Headers', 'Content-Length, Content-Range, Accept-Ranges, ETag')

  if (req.method === 'OPTIONS') {
    res.setHeader('Access-Control-Allow-Headers', 'Range')
    res.writeHead(204).end()
    return 204
  }
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { Allow: 'GET, HEAD' }).end()
    return 405
  }

  let pathname: string
  try {
    pathname = decodeURIComponent(new URL(req.url ?? '/', 'http://x').pathname)
  } catch {
    res.writeHead(400).end()
    return 400
  }
  const filePath = resolve(root, '.' + pathname)
  if (filePath !== root && !filePath.startsWith(root + sep)) {
    res.writeHead(403).end()
    return 403
  }

  const info = await stat(filePath).catch(() => null)
  if (!info?.isFile()) {
    res.writeHead(404, { 'Content-Type': 'text/plain' }).end('Not found')
    return 404
  }

  const size = info.size
  const etag = `"${size.toString(16)}-${Math.floor(info.mtimeMs).toString(16)}"`
  res.setHeader('Accept-Ranges', 'bytes')
  res.setHeader('ETag', etag)
  res.setHeader('Content-Type', MIME[extname(filePath).toLowerCase()] ?? 'application/octet-stream')
  // Giống cấu hình R2 thật: con trỏ latest.json không cache, còn lại bất biến.
  res.setHeader(
    'Cache-Control',
    pathname.endsWith('latest.json') || pathname.endsWith('.yml') ? 'no-cache' : 'public, max-age=31536000, immutable'
  )

  let start = 0
  let end = size - 1
  let status = 200
  const rangeHeader = req.headers.range
  // If-Range: chỉ trả một phần nếu file chưa đổi; nếu đổi thì trả cả file.
  const ifRange = req.headers['if-range']
  if (rangeHeader && (!ifRange || ifRange === etag)) {
    const range = parseRange(rangeHeader, size)
    if (range === 'invalid') {
      res.writeHead(416, { 'Content-Range': `bytes */${size}` }).end()
      return 416
    }
    ;({ start, end } = range)
    status = 206
    res.setHeader('Content-Range', `bytes ${start}-${end}/${size}`)
  }

  res.writeHead(status, { 'Content-Length': size === 0 ? 0 : end - start + 1 })
  if (req.method === 'HEAD' || size === 0) {
    res.end()
    return status
  }

  const source = createReadStream(filePath, { start, end })
  try {
    if (throttleBps > 0) await pipeline(source, new Throttle(throttleBps), res)
    else await pipeline(source, res)
  } catch {
    // Client ngắt kết nối giữa chừng (tạm dừng / mất mạng) — chuyện bình thường.
  }
  return status
}

const server = createServer((req, res) => {
  const t0 = Date.now()
  handle(req, res)
    .then((status) => {
      if (!args.quiet) {
        const range = req.headers.range ? ` [${req.headers.range}]` : ''
        console.log(`${req.method} ${req.url}${range} → ${status} (${Date.now() - t0}ms)`)
      }
    })
    .catch((err: unknown) => {
      console.error(err)
      if (!res.headersSent) res.writeHead(500).end()
    })
})

server.listen(port, () => {
  console.log(`dev-cdn đang phục vụ ${root}`)
  console.log(`  http://localhost:${port}/`)
  if (throttleBps) console.log(`  giới hạn tốc độ: ${args.throttle}/s mỗi kết nối`)
})
