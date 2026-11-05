import { createHash } from 'node:crypto'
import { createReadStream } from 'node:fs'
import { readdir, stat } from 'node:fs/promises'
import { join, relative, sep } from 'node:path'
import { pipeline } from 'node:stream/promises'
import type { ManifestFile } from '@launcher/shared'
import { EXCLUDED_DIRS, EXCLUDED_FILES, objectKeyFor } from '../../../packages/shared/src/publishRules.ts'

export { objectKeyFor }

export interface ScannedFile {
  /** Đường dẫn tương đối, dùng dấu `/`. */
  path: string
  absPath: string
  size: number
}

export async function scanDir(rootDir: string): Promise<{ files: ScannedFile[]; skipped: string[] }> {
  const files: ScannedFile[] = []
  const skipped: string[] = []

  async function walk(dir: string): Promise<void> {
    const entries = await readdir(dir, { withFileTypes: true })
    for (const entry of entries) {
      const abs = join(dir, entry.name)
      const rel = relative(rootDir, abs).split(sep).join('/')
      if (entry.isDirectory()) {
        if (EXCLUDED_DIRS.some((re) => re.test(entry.name))) skipped.push(rel + '/')
        else await walk(abs)
      } else if (entry.isFile()) {
        if (EXCLUDED_FILES.some((re) => re.test(entry.name))) {
          skipped.push(rel)
          continue
        }
        const { size } = await stat(abs)
        files.push({ path: rel, absPath: abs, size })
      } else {
        skipped.push(rel + ' (symlink/khác)')
      }
    }
  }

  await walk(rootDir)
  files.sort((a, b) => a.path.localeCompare(b.path))
  return { files, skipped }
}

export async function sha256File(absPath: string): Promise<string> {
  const hash = createHash('sha256')
  await pipeline(createReadStream(absPath), hash)
  return hash.digest('hex')
}


/** Hash nhiều file song song (giới hạn số luồng để không nghẽn đĩa). */
export async function hashFiles(
  files: ScannedFile[],
  onProgress?: (done: number, total: number, bytes: number) => void,
  concurrency = 4
): Promise<ManifestFile[]> {
  const out: ManifestFile[] = new Array(files.length)
  let next = 0
  let done = 0
  let bytes = 0
  async function worker(): Promise<void> {
    while (next < files.length) {
      const i = next++
      const f = files[i]!
      const sha256 = await sha256File(f.absPath)
      out[i] = { path: f.path, size: f.size, sha256, objectKey: objectKeyFor(sha256) }
      done++
      bytes += f.size
      onProgress?.(done, files.length, bytes)
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, files.length) }, worker))
  return out
}
