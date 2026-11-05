#!/usr/bin/env node
/**
 * Kiểm tra cấu hình Cloudflare R2 trước khi phát hành:  npm run r2:check
 *
 * 1. Upload một file thử bằng API key trong .env (R2_*)
 * 2. Tải lại qua địa chỉ công khai ORO_CDN_URL — đúng cách launcher của người chơi tải
 * 3. Thử tải một đoạn (HTTP Range) — launcher cần để tải tiếp khi bị ngắt
 * 4. Xoá file thử
 */
import { randomBytes } from 'node:crypto'
import { rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { R2Storage } from './storage.ts'
import { CDN_IS_LOCAL, PUBLIC_CDN_URL } from './workdir.ts'

const ok = (m: string): void => console.log(`  ✔ ${m}`)
function fail(m: string, hint?: string): never {
  console.error(`  ✖ ${m}${hint ? `\n    → ${hint}` : ''}\n`)
  process.exit(1)
}

function explain(err: unknown): string | undefined {
  const name = (err as { name?: string })?.name ?? ''
  const code = (err as { Code?: string })?.Code ?? ''
  const all = `${name} ${code} ${String(err)}`
  if (/InvalidAccessKeyId|SignatureDoesNotMatch|Unauthorized/i.test(all))
    return 'Sai R2_ACCESS_KEY_ID / R2_SECRET_ACCESS_KEY (copy lại từ trang tạo API token).'
  if (/NoSuchBucket/i.test(all)) return 'Sai R2_BUCKET, hoặc bucket nằm ở account khác R2_ACCOUNT_ID.'
  if (/AccessDenied/i.test(all)) return 'API token không có quyền Object Read & Write cho bucket này.'
  if (/ENOTFOUND|getaddrinfo/i.test(all)) return 'Sai R2_ACCOUNT_ID, hoặc mất mạng.'
  return undefined
}

let storage: R2Storage
try {
  storage = R2Storage.fromEnv()
} catch (err) {
  fail((err as Error).message)
}
console.log(`\nKiểm tra ${storage.label}\n`)

const key = `_check/${Date.now()}.bin`
const data = randomBytes(256 * 1024)
const tmp = join(tmpdir(), `oro-r2-check-${process.pid}.bin`)
await writeFile(tmp, data)

try {
  await storage.putFile(key, tmp, { immutable: false })
  ok(`Upload bằng API key (${key})`)
} catch (err) {
  fail(`Upload thất bại: ${(err as Error).message}`, explain(err))
} finally {
  await rm(tmp, { force: true })
}

try {
  if (CDN_IS_LOCAL) {
    console.log('  – Bỏ qua tải công khai: chưa đặt ORO_CDN_URL trong .env (địa chỉ public của bucket).')
  } else {
    const url = `${PUBLIC_CDN_URL}/${key}`
    let res: Response
    try {
      res = await fetch(url, { cache: 'no-store' })
    } catch (err) {
      fail(`Không kết nối được ${PUBLIC_CDN_URL}: ${(err as Error).message}`, 'Kiểm tra lại ORO_CDN_URL.')
    }
    if (!res.ok) {
      fail(
        `Tải công khai ${url} trả về ${res.status}`,
        res.status === 404 || res.status === 401 || res.status === 403
          ? 'Bucket chưa bật public (Settings → Public access: custom domain hoặc r2.dev), hoặc ORO_CDN_URL trỏ sang bucket khác.'
          : undefined
      )
    }
    const body = Buffer.from(await res.arrayBuffer())
    if (!body.equals(data)) fail('Tải công khai được nhưng nội dung khác file vừa upload.')
    ok(`Tải công khai qua ${PUBLIC_CDN_URL}`)

    const part = await fetch(url, { headers: { Range: 'bytes=1000-1999' }, cache: 'no-store' })
    const chunk = Buffer.from(await part.arrayBuffer())
    if (part.status !== 206 || !chunk.equals(data.subarray(1000, 2000))) {
      fail(`Tải một đoạn (Range) trả về ${part.status}, launcher sẽ không tải tiếp được khi bị ngắt.`)
    }
    ok('Tải một đoạn (HTTP Range) để tải tiếp')
  }
} finally {
  await storage.delete(key).then(
    () => ok('Xoá file thử'),
    (err) => console.warn(`  ! Không xoá được ${key}: ${(err as Error).message}`)
  )
}

console.log(
  CDN_IS_LOCAL
    ? '\nAPI key dùng được. Đặt ORO_CDN_URL rồi chạy lại để kiểm tra phía người chơi.\n'
    : '\n✔ R2 sẵn sàng. Phát hành bằng --target r2.\n'
)
