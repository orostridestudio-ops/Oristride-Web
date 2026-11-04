import { createHash, type Hash } from 'node:crypto'
import { createReadStream, createWriteStream } from 'node:fs'
import { copyFile, mkdir, rename, rm, stat, unlink } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { Readable, Transform, type TransformCallback } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import type { GameManifest, ManifestFile } from '@shared/manifest'
import { cdnUrl } from './cdn'
import { DOWNLOAD_CONCURRENCY, DOWNLOAD_RETRIES } from './config'
import { META_DIR, safeJoin } from './paths'
import { freeBytesAt } from './settings'

export type PatchPhase = 'checking' | 'downloading' | 'installing'

export interface PatchProgress {
  phase: PatchPhase
  bytesDone: number
  bytesTotal: number
  /** byte/giây, chỉ có ý nghĩa khi đang tải */
  speed: number
}

export interface PatchOptions {
  installPath: string
  /** Manifest đích (bản muốn có trên máy sau khi xong). */
  target: GameManifest
  /** Manifest bản đang cài (null nếu cài mới). Dùng để bỏ qua file không đổi và xoá file thừa. */
  installed: GameManifest | null
  /** true = hash lại mọi file trên đĩa, không tin manifest cũ ("Kiểm tra file"). */
  fullVerify: boolean
  onProgress(p: PatchProgress): void
}

export interface PatchResult {
  downloadedBytes: number
  downloadedFiles: number
  repairedFiles: number
}

class AbortedError extends Error {
  constructor() {
    super('aborted')
    this.name = 'AbortError'
  }
}

export function isAbortError(err: unknown): boolean {
  return err instanceof Error && (err.name === 'AbortError' || err instanceof AbortedError)
}

async function sizeOf(path: string): Promise<number | null> {
  try {
    const s = await stat(path)
    return s.isFile() ? s.size : null
  } catch {
    return null
  }
}

/** Chuyển dữ liệu qua, đồng thời cập nhật hash và đếm byte. */
class HashCounter extends Transform {
  private readonly hash: Hash
  private readonly onBytes: (n: number) => void
  constructor(hash: Hash, onBytes: (n: number) => void) {
    super()
    this.hash = hash
    this.onBytes = onBytes
  }
  override _transform(chunk: Buffer, _enc: BufferEncoding, done: TransformCallback): void {
    this.hash.update(chunk)
    this.onBytes(chunk.length)
    done(null, chunk)
  }
}

async function hashInto(hash: Hash, path: string, signal: AbortSignal, onBytes?: (n: number) => void): Promise<void> {
  for await (const chunk of createReadStream(path, { signal })) {
    hash.update(chunk as Buffer)
    onBytes?.((chunk as Buffer).length)
  }
}

/**
 * Một lần cài / cập nhật / sửa lỗi game.
 *
 * 1. Kiểm tra: so file trên đĩa với manifest đích → danh sách file cần tải.
 * 2. Tải: vào <game>/.oro/staging/<sha256>.part, hỗ trợ tải tiếp (HTTP Range), kiểm sha256.
 * 3. Cài: chuyển file từ staging vào đúng chỗ, xoá file không còn trong bản mới, ghi manifest.
 *
 * Game chỉ bị đụng tới ở bước 3, nên tạm dừng / mất mạng giữa chừng không làm hỏng bản đang cài.
 */
export class PatchJob {
  private readonly opts: PatchOptions
  private readonly controller = new AbortController()
  private readonly stagingDir: string
  private progress: PatchProgress = { phase: 'checking', bytesDone: 0, bytesTotal: 0, speed: 0 }
  private speedSamples: { t: number; bytes: number }[] = []
  private lastEmit = 0

  constructor(opts: PatchOptions) {
    this.opts = opts
    this.stagingDir = join(opts.installPath, META_DIR, 'staging')
  }

  get signal(): AbortSignal {
    return this.controller.signal
  }

  abort(): void {
    this.controller.abort(new AbortedError())
  }

  private throwIfAborted(): void {
    if (this.controller.signal.aborted) throw new AbortedError()
  }

  private setPhase(phase: PatchPhase, bytesTotal: number, bytesDone = 0): void {
    this.progress = { phase, bytesTotal, bytesDone, speed: 0 }
    this.speedSamples = [{ t: Date.now(), bytes: bytesDone }]
    this.emit(true)
  }

  private addBytes(n: number): void {
    this.progress.bytesDone += n
    this.emit(false)
  }

  /** Gửi tiến trình tối đa ~6 lần/giây; tốc độ tính trên cửa sổ trượt 3 giây. */
  private emit(force: boolean): void {
    const now = Date.now()
    if (!force && now - this.lastEmit < 150) return
    this.lastEmit = now
    this.speedSamples.push({ t: now, bytes: this.progress.bytesDone })
    while (this.speedSamples.length > 2 && now - this.speedSamples[0]!.t > 3000) this.speedSamples.shift()
    const first = this.speedSamples[0]!
    const dt = (now - first.t) / 1000
    this.progress.speed = dt > 0.2 ? Math.max(0, (this.progress.bytesDone - first.bytes) / dt) : 0
    this.opts.onProgress({ ...this.progress })
  }

  async run(): Promise<PatchResult> {
    const { installPath, target, installed, fullVerify } = this.opts
    await mkdir(this.stagingDir, { recursive: true })

    // ---------- 1. Kiểm tra ----------
    const installedByPath = new Map(installed?.files.map((f) => [f.path, f]) ?? [])
    const needed: ManifestFile[] = []
    const toHash: { file: ManifestFile; abs: string }[] = []

    for (const f of target.files) {
      const abs = safeJoin(installPath, f.path)
      const size = await sizeOf(abs)
      if (size !== f.size) {
        needed.push(f)
        continue
      }
      const old = installedByPath.get(f.path)
      // Đường nhanh: file đã được launcher cài với đúng hash và kích thước vẫn khớp → tin là không đổi.
      if (!fullVerify && old && old.sha256 === f.sha256) continue
      toHash.push({ file: f, abs })
    }

    this.setPhase('checking', toHash.reduce((s, x) => s + x.file.size, 0))
    let repairedFiles = 0
    for (const { file, abs } of toHash) {
      this.throwIfAborted()
      const hash = createHash('sha256')
      await hashInto(hash, abs, this.signal, (n) => this.addBytes(n))
      if (hash.digest('hex') !== file.sha256) {
        needed.push(file)
        if (fullVerify) repairedFiles++
      }
    }

    // ---------- 2. Tải ----------
    const unique = new Map<string, ManifestFile>()
    for (const f of needed) unique.set(f.sha256, f)
    const objects = [...unique.values()]

    let alreadyHave = 0
    let remaining = 0
    for (const o of objects) {
      const done = await sizeOf(this.finalPath(o))
      if (done === o.size) {
        alreadyHave += o.size
        continue
      }
      const part = (await sizeOf(this.partPath(o))) ?? 0
      alreadyHave += Math.min(part, o.size)
      remaining += o.size - Math.min(part, o.size)
    }

    const free = await freeBytesAt(installPath)
    // Cần chỗ cho phần còn phải tải + 5% dự phòng.
    if (free !== null && free < remaining * 1.05) {
      const gb = (n: number): string => (n / 1024 ** 3).toFixed(2) + ' GB'
      throw new Error(`Not enough disk space: ${gb(remaining)} needed, only ${gb(free)} free.`)
    }

    const totalDownload = objects.reduce((s, o) => s + o.size, 0)
    this.setPhase('downloading', totalDownload, alreadyHave)
    let next = 0
    const worker = async (): Promise<void> => {
      while (next < objects.length) {
        this.throwIfAborted()
        await this.fetchObject(objects[next++]!)
      }
    }
    await Promise.all(Array.from({ length: Math.min(DOWNLOAD_CONCURRENCY, objects.length) }, worker))
    this.throwIfAborted()

    // ---------- 3. Cài ----------
    this.setPhase('installing', needed.length)
    // Đếm số chỗ cần mỗi object: chỗ cuối cùng thì rename (nhanh), các chỗ trước thì copy.
    const usesLeft = new Map<string, number>()
    for (const f of needed) usesLeft.set(f.sha256, (usesLeft.get(f.sha256) ?? 0) + 1)
    for (const f of needed) {
      const abs = safeJoin(installPath, f.path)
      await mkdir(dirname(abs), { recursive: true })
      const src = this.finalPath(f)
      const left = (usesLeft.get(f.sha256) ?? 1) - 1
      usesLeft.set(f.sha256, left)
      try {
        if (left > 0) await copyFile(src, abs)
        else await rename(src, abs)
      } catch (err) {
        const code = (err as NodeJS.ErrnoException).code
        if (code === 'EBUSY' || code === 'EPERM') {
          throw new Error(`Can't write ${f.path} — the game may be running. Close it and try again.`)
        }
        throw err
      }
      this.addBytes(1)
    }

    // Xoá file có ở bản cũ nhưng không còn ở bản mới (file người chơi tự tạo thì không đụng tới).
    const targetPaths = new Set(target.files.map((f) => f.path))
    for (const old of installed?.files ?? []) {
      if (targetPaths.has(old.path)) continue
      await unlink(safeJoin(installPath, old.path)).catch(() => undefined)
    }

    await rm(this.stagingDir, { recursive: true, force: true })
    this.emit(true)

    return { downloadedBytes: totalDownload, downloadedFiles: objects.length, repairedFiles }
  }

  private partPath(f: ManifestFile): string {
    return join(this.stagingDir, `${f.sha256}.part`)
  }
  private finalPath(f: ManifestFile): string {
    return join(this.stagingDir, f.sha256)
  }

  /** Tải một object về staging, có thử lại; bỏ qua nếu đã tải xong từ lần trước. */
  private async fetchObject(f: ManifestFile): Promise<void> {
    if ((await sizeOf(this.finalPath(f))) === f.size) return
    let lastErr: unknown
    for (let attempt = 0; attempt <= DOWNLOAD_RETRIES; attempt++) {
      this.throwIfAborted()
      if (attempt > 0) {
        await new Promise((r) => setTimeout(r, 1000 * 2 ** (attempt - 1)))
        this.throwIfAborted()
      }
      try {
        await this.downloadOnce(f)
        return
      } catch (err) {
        if (isAbortError(err) || this.signal.aborted) throw new AbortedError()
        lastErr = err
        console.warn(`[patcher] ${f.path} attempt ${attempt + 1} failed:`, (err as Error).message)
      }
    }
    throw new Error(`Failed to download ${f.path}: ${(lastErr as Error)?.message ?? 'unknown error'}`)
  }

  private async downloadOnce(f: ManifestFile): Promise<void> {
    const part = this.partPath(f)
    let start = (await sizeOf(part)) ?? 0
    let hash = createHash('sha256')

    if (start > f.size) {
      await rm(part, { force: true })
      this.addBytes(-f.size) // lúc lập kế hoạch đã tính min(part, size) = size byte
      start = 0
    } else if (start > 0) {
      // Tải tiếp: hash lại phần đã có (byte này đã được tính vào tiến trình từ trước).
      await hashInto(hash, part, this.signal)
    }

    if (start < f.size) {
      const res = await fetch(cdnUrl(f.objectKey), {
        headers: start > 0 ? { Range: `bytes=${start}-` } : {},
        signal: this.signal,
        cache: 'no-store'
      })
      if (start > 0 && res.status === 200) {
        // Server không hỗ trợ Range → tải lại từ đầu.
        this.addBytes(-start)
        start = 0
        hash = createHash('sha256')
      } else if (!res.ok) {
        await res.body?.cancel()
        throw new Error(`HTTP ${res.status}`)
      }
      if (!res.body) throw new Error('Empty response')

      const out = createWriteStream(part, { flags: start > 0 ? 'a' : 'w' })
      let received = 0
      // Nếu bị ngắt giữa chừng, byte đã ghi vẫn nằm trong file .part → lần sau tải tiếp từ đó.
      await pipeline(
        Readable.fromWeb(res.body as import('node:stream/web').ReadableStream<Uint8Array>),
        new HashCounter(hash, (n) => {
          received += n
          this.addBytes(n)
        }),
        out,
        { signal: this.signal }
      )
      if (start + received !== f.size) throw new Error(`Incomplete data (${start + received}/${f.size} bytes)`)
    }

    if (hash.digest('hex') !== f.sha256) {
      await rm(part, { force: true })
      this.addBytes(-f.size)
      throw new Error('Downloaded file is corrupted (sha256 mismatch)')
    }
    await rename(part, this.finalPath(f))
  }
}
