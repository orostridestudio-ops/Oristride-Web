/**
 * Phát hành bản build game từ trình duyệt: quét thư mục → sha256 từng file → chỉ upload file
 * chưa có trên kho → ghi manifest → đổi phiên bản hiện hành. Cùng kết quả với CLI publisher.
 * Mọi thao tác ghi đi qua Worker /api (xem worker/index.ts); đăng nhập do Cloudflare Access kiểm tra.
 */
import { createSHA256 } from 'hash-wasm'
import type { GameManifest, ManifestFile } from '@shared/manifest'
import { isExcluded, objectKeyFor } from '@shared/publishRules'


export interface ReleaseInfo {
  version: string
  createdAt: string | null
  totalSize: number | null
  fileCount: number | null
  publishedBy: string | null
}

export interface BuildFile {
  /** Đường dẫn tương đối trong thư mục build, dấu `/`. */
  path: string
  file: File
}

export interface PickedBuild {
  rootName: string
  files: BuildFile[]
  skipped: string[]
  totalSize: number
}

// ---------- API ----------

/*
 * Đăng nhập do Cloudflare Access lo: cookie của Access tự đi kèm mọi request cùng origin, không cần header.
 * Phiên Access hết hạn → Access chuyển hướng request sang trang đăng nhập (khác origin).
 */
const SIGNED_OUT = 'Could not reach the CMS server. If you have been away for a while, your sign-in may have expired: reload the page.'

export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await withRetry(async () => {
    let r: Response
    try {
      r = await fetch(`/api/${path}`, {
        ...init,
        redirect: 'manual',
        headers: { 'content-type': 'application/json', ...init.headers }
      })
    } catch (err) {
      if ((err as Error).name === 'AbortError') throw err
      throw new Error(SIGNED_OUT)
    }
    if (r.type === 'opaqueredirect') throw new Error('Your sign-in expired. Reload the page to sign in again.')
    if (r.status >= 500) {
      const body = (await r.json().catch(() => ({}))) as { error?: string }
      throw new Error(body.error ?? `Server error ${r.status}`)
    }
    return r
  }, init.signal ?? undefined)
  const body = (await res.json().catch(() => ({}))) as T & { error?: string }
  if (!res.ok) throw new Error(body.error ?? `Request failed (${res.status})`)
  return body
}

async function withRetry<T>(fn: () => Promise<T>, signal?: AbortSignal, tries = 4): Promise<T> {
  for (let i = 0; ; i++) {
    try {
      return await fn()
    } catch (err) {
      if (signal?.aborted || i >= tries - 1 || (err as Error).name === 'AbortError') throw err
      await new Promise((r) => setTimeout(r, 1000 * 2 ** i))
    }
  }
}

export const listReleases = (gameId: string): Promise<{ latest: string | null; releases: ReleaseInfo[] }> => api(`games/${gameId}/releases`)

export const setLatest = (gameId: string, version: string): Promise<unknown> =>
  api(`games/${gameId}/latest`, {
    method: 'PUT',
    body: JSON.stringify({ version })
  })

/** Kết quả dọn file trên kho sau khi xoá. keptRecent: file mới upload (< 1 giờ) chưa dọn. */
export interface CleanupResult {
  deletedFiles: number
  freedBytes: number
  keptRecent: number
}

export const deleteRelease = (gameId: string, version: string): Promise<CleanupResult> =>
  api(`games/${gameId}/releases/${encodeURIComponent(version)}`, { method: 'DELETE' })

export const deleteAllReleases = (gameId: string): Promise<CleanupResult & { deletedVersions: number }> =>
  api(`games/${gameId}/releases`, { method: 'DELETE', body: JSON.stringify({ confirm: gameId }) })

// ---------- Chọn thư mục ----------

function finish(rootName: string, all: BuildFile[]): PickedBuild {
  const files: BuildFile[] = []
  const skipped = new Set<string>()
  for (const f of all) {
    if (isExcluded(f.path)) {
      // Báo theo thư mục cho gọn (vd: Game_BurstDebugInformation_DoNotShip/)
      const parts = f.path.split('/')
      const dirIdx = parts.findIndex((p, i) => i < parts.length - 1 && isExcluded(`${parts.slice(0, i + 1).join('/')}/x`))
      skipped.add(dirIdx >= 0 ? parts.slice(0, dirIdx + 1).join('/') + '/' : f.path)
    } else files.push(f)
  }
  files.sort((a, b) => a.path.localeCompare(b.path))
  return {
    rootName,
    files,
    skipped: [...skipped],
    totalSize: files.reduce((s, f) => s + f.file.size, 0)
  }
}

/** Từ <input type="file" webkitdirectory>: đường dẫn có dạng "TênThưMục/sub/file". */
export function fromFileList(list: FileList): PickedBuild {
  const all = [...list].map((file) => {
    const rel = (file as File & { webkitRelativePath: string }).webkitRelativePath || file.name
    return {
      path: rel.split('/').slice(1).join('/') || file.name,
      file,
      root: rel.split('/')[0] ?? ''
    }
  })
  return finish(all[0]?.root ?? '', all)
}

/** Từ kéo-thả: đúng một thư mục. */
export async function fromDrop(items: DataTransferItemList): Promise<PickedBuild> {
  const entries = [...items].map((i) => i.webkitGetAsEntry()).filter((e): e is FileSystemEntry => !!e)
  const dirs = entries.filter((e) => e.isDirectory) as FileSystemDirectoryEntry[]
  if (dirs.length !== 1 || entries.length !== 1) throw new Error('Drop the whole build folder (one folder), not individual files.')
  const root = dirs[0]!
  const out: BuildFile[] = []

  const readAll = (dir: FileSystemDirectoryEntry): Promise<FileSystemEntry[]> =>
    new Promise((resolve, reject) => {
      const reader = dir.createReader()
      const acc: FileSystemEntry[] = []
      const next = (): void =>
        reader.readEntries((batch) => {
          if (!batch.length) resolve(acc)
          else {
            acc.push(...batch)
            next()
          }
        }, reject)
      next()
    })

  const walk = async (dir: FileSystemDirectoryEntry, prefix: string): Promise<void> => {
    for (const e of await readAll(dir)) {
      const rel = prefix ? `${prefix}/${e.name}` : e.name
      if (e.isDirectory) await walk(e as FileSystemDirectoryEntry, rel)
      else {
        const file = await new Promise<File>((res, rej) => (e as FileSystemFileEntry).file(res, rej))
        out.push({ path: rel, file })
      }
    }
  }
  await walk(root, '')
  return finish(root.name, out)
}

// ---------- Phát hành ----------

export type Stage = 'hashing' | 'checking' | 'uploading' | 'publishing' | 'done'

export interface Progress {
  stage: Stage
  doneBytes: number
  totalBytes: number
  doneFiles: number
  totalFiles: number
  /** Số file / dung lượng đã có trên kho nên không phải upload. */
  reusedFiles?: number
  reusedBytes?: number
}

const READ_CHUNK = 8 * 1024 * 1024
/** Mỗi request ≤ 100 MB (giới hạn Workers) → file lớn chia phần 64 MB. */
const PART_SIZE = 64 * 1024 * 1024
const CONCURRENCY = 4

async function sha256Of(file: File, onBytes: (n: number) => void, signal: AbortSignal): Promise<string> {
  const h = await createSHA256()
  h.init()
  for (let off = 0; off < file.size; off += READ_CHUNK) {
    if (signal.aborted) throw new DOMException('Cancelled', 'AbortError')
    const buf = new Uint8Array(await file.slice(off, off + READ_CHUNK).arrayBuffer())
    h.update(buf)
    onBytes(buf.byteLength)
  }
  return h.digest('hex')
}

async function pool<T>(items: T[], n: number, fn: (item: T) => Promise<void>): Promise<void> {
  let next = 0
  await Promise.all(
    Array.from({ length: Math.min(n, items.length) }, async () => {
      while (next < items.length) await fn(items[next++]!)
    })
  )
}

/** PUT bằng XHR để có tiến trình upload. onBytes nhận số byte mới gửi thêm. */
function xhrPut(url: string, body: Blob, onBytes: (n: number) => void, signal: AbortSignal): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    let sent = 0
    xhr.open('PUT', url)
    xhr.upload.onprogress = (e) => {
      onBytes(e.loaded - sent)
      sent = e.loaded
    }
    xhr.onload = () => {
      let body: { error?: string } = {}
      try {
        body = JSON.parse(xhr.responseText)
      } catch {
        /* bỏ qua */
      }
      if (xhr.status >= 200 && xhr.status < 300) resolve(body)
      else {
        onBytes(-sent)
        reject(new Error(body.error ?? `Upload failed (${xhr.status})`))
      }
    }
    xhr.onerror = () => {
      onBytes(-sent)
      reject(new Error(`Network error while uploading. ${SIGNED_OUT}`))
    }
    xhr.onabort = () => {
      onBytes(-sent)
      reject(new DOMException('Cancelled', 'AbortError'))
    }
    signal.addEventListener('abort', () => xhr.abort(), { once: true })
    xhr.send(body)
  })
}

/**
 * Upload một file lên đường dẫn API `path` (vd: `files/<sha256>` hoặc `launcher/files/<tên>`).
 * File ≤ 64 MB gửi một lần; lớn hơn thì chia phần 64 MB.
 */
export async function uploadFile(path: string, file: File, onBytes: (n: number) => void, signal: AbortSignal): Promise<void> {
  const base = `/api/${path}`
  if (file.size <= PART_SIZE) {
    await withRetry(async () => xhrPut(base, file, onBytes, signal), signal)
    return
  }
  const { uploadId } = await api<{ uploadId: string }>(`${path}/uploads`, { method: 'POST', body: '{}', signal })
  const id = encodeURIComponent(uploadId)
  try {
    const parts: { partNumber: number; etag: string }[] = []
    for (let n = 1, off = 0; off < file.size; n++, off += PART_SIZE) {
      const part = (await withRetry(
        async () => xhrPut(`${base}/uploads/${id}/${n}`, file.slice(off, off + PART_SIZE), onBytes, signal),
        signal
      )) as { partNumber: number; etag: string }
      parts.push({ partNumber: part.partNumber, etag: part.etag })
    }
    await api(`${path}/uploads/${id}/complete`, {
      method: 'POST',
      body: JSON.stringify({ parts, size: file.size }),
      signal
    })
  } catch (err) {
    void api(`${path}/uploads/${id}`, { method: 'DELETE' }).catch(() => {})
    throw err
  }
}

const uploadOne = (f: ManifestFile, file: File, onBytes: (n: number) => void, signal: AbortSignal): Promise<void> =>
  uploadFile(`files/${f.sha256}`, file, onBytes, signal)

export async function publishBuild(opts: {
  gameId: string
  version: string
  executable: string
  build: PickedBuild
  makeLatest: boolean
  signal: AbortSignal
  onProgress: (p: Progress) => void
}): Promise<void> {
  const { gameId, version, build, signal } = opts
  const totalFiles = build.files.length
  const totalBytes = build.totalSize

  // 1. Hash (đọc file trên máy, không gửi đi đâu)
  let hashed = 0
  let doneFiles = 0
  const report = (p: Partial<Progress> & { stage: Stage }): void =>
    opts.onProgress({
      doneBytes: 0,
      totalBytes,
      doneFiles: 0,
      totalFiles,
      ...p
    })
  const files: ManifestFile[] = new Array(totalFiles)
  await pool(
    build.files.map((f, i) => ({ f, i })),
    3,
    async ({ f, i }) => {
      const sha256 = await sha256Of(
        f.file,
        (n) => {
          hashed += n
          report({ stage: 'hashing', doneBytes: hashed, doneFiles })
        },
        signal
      )
      files[i] = {
        path: f.path,
        size: f.file.size,
        sha256,
        objectKey: objectKeyFor(sha256)
      }
      doneFiles++
      report({ stage: 'hashing', doneBytes: hashed, doneFiles })
    }
  )

  // 2. So với kho: phiên bản đã có chưa, file nào chưa có
  report({ stage: 'checking' })
  const unique = new Map<string, { meta: ManifestFile; file: File }>()
  files.forEach((m, i) => unique.set(m.objectKey, { meta: m, file: build.files[i]!.file }))
  const keys = [...unique.keys()]
  const missing = new Set<string>()
  for (let i = 0; i < keys.length; i += 800) {
    const res = await api<{ versionExists: boolean; missing: string[] }>(`games/${gameId}/check`, {
      method: 'POST',
      body: JSON.stringify({ version, objectKeys: keys.slice(i, i + 800) }),
      signal
    })
    if (res.versionExists) throw new Error(`Version ${version} already exists. Use a new version number.`)
    res.missing.forEach((k) => missing.add(k))
  }
  const toUpload = [...missing].map((k) => unique.get(k)!)
  const uploadBytes = toUpload.reduce((s, e) => s + e.meta.size, 0)
  const reused = {
    reusedFiles: unique.size - toUpload.length,
    reusedBytes: [...unique.values()].reduce((s, e) => s + e.meta.size, 0) - uploadBytes
  }

  // 3. Upload file thiếu
  let sent = 0
  let uploaded = 0
  const up = (): void =>
    opts.onProgress({
      stage: 'uploading',
      doneBytes: sent,
      totalBytes: uploadBytes,
      doneFiles: uploaded,
      totalFiles: toUpload.length,
      ...reused
    })
  up()
  await pool(toUpload, CONCURRENCY, async (e) => {
    await uploadOne(
      e.meta,
      e.file,
      (n) => {
        sent += n
        up()
      },
      signal
    )
    uploaded++
    up()
  })

  // 4. Manifest + phiên bản hiện hành (Worker kiểm tra lại mọi file đã có đủ)
  opts.onProgress({
    stage: 'publishing',
    doneBytes: 0,
    totalBytes: 0,
    doneFiles: 0,
    totalFiles: 0,
    ...reused
  })
  const manifest: GameManifest = {
    schemaVersion: 1,
    gameId,
    version,
    createdAt: new Date().toISOString(),
    executable: opts.executable,
    totalSize: totalBytes,
    files
  }
  await api(`games/${gameId}/releases`, {
    method: 'POST',
    body: JSON.stringify({ manifest, makeLatest: opts.makeLatest }),
    signal
  })
  opts.onProgress({
    stage: 'done',
    doneBytes: uploadBytes,
    totalBytes: uploadBytes,
    doneFiles: toUpload.length,
    totalFiles: toUpload.length,
    ...reused
  })
}

export function fmtBytes(n: number): string {
  if (n < 1024) return `${n} B`
  const u = ['KB', 'MB', 'GB', 'TB']
  let v = n / 1024
  let i = 0
  while (v >= 1024 && i < u.length - 1) {
    v /= 1024
    i++
  }
  return `${v.toFixed(v >= 100 ? 0 : 1)} ${u[i]}`
}
