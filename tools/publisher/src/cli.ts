#!/usr/bin/env node
/**
 * Publisher: đưa một bản build game lên kho chứa.
 *
 *   npm run publish-game -- --game sky-raiders --version 1.0.1 --dir "D:\Builds\SkyRaiders"
 *   npm run publish-game -- ... --target r2         # lên Cloudflare R2 thay vì dev-cdn
 *   npm run publish-game -- ... --dry-run           # chỉ tính toán, không upload
 *
 * Quy trình: quét thư mục → sha256 từng file → upload file chưa có trên kho (theo hash)
 * → upload manifest.json → cuối cùng mới đổi latest.json (người chơi chỉ thấy bản mới khi mọi thứ đã sẵn sàng).
 */
import { existsSync } from 'node:fs'
import { stat } from 'node:fs/promises'
import { resolve } from 'node:path'
import { parseArgs } from 'node:util'
import type { GameManifest, LatestPointer, ManifestFile } from '@launcher/shared'
import { hashFiles, scanDir } from './scan.ts'
import { LocalStorage, R2Storage, type Storage } from './storage.ts'

const REPO_ROOT = resolve(import.meta.dirname, '../../..')
const GAME_ID_RE = /^[a-z0-9][a-z0-9-]{1,48}$/
const VERSION_RE = /^\d+\.\d+\.\d+(?:[-+][0-9A-Za-z.-]+)?$/

const HELP = `Orostride publisher — đưa bản build game lên kho chứa

Cách dùng:
  npm run publish-game -- --game <id> --version <x.y.z> --dir <thư mục build> [tuỳ chọn]
  npm run publish-game -- --game <id> --set-latest <x.y.z>     # đổi bản mới nhất / rollback

Bắt buộc:
  --game <id>          Mã game, chữ thường và dấu gạch ngang (vd: sky-raiders)
  --version <x.y.z>    Phiên bản mới (vd: 1.0.1)
  --dir <path>         Thư mục build của game (chứa file .exe)

Tuỳ chọn:
  --exe <file>         File chạy chính, tương đối với --dir (mặc định: tự tìm .exe ở thư mục gốc)
  --target local|r2    Nơi upload (mặc định: local = thư mục .dev-cdn cho dev-cdn)
  --cdn-root <path>    Thư mục kho khi --target local (mặc định: <repo>/.dev-cdn)
  --no-latest          Upload nhưng chưa đặt làm phiên bản mới nhất
  --force              Ghi đè nếu phiên bản này đã tồn tại
  --dry-run            Chỉ quét + hash + báo cáo, không upload gì
  --set-latest <x.y.z> Không upload; chỉ trỏ latest.json về một phiên bản đã có trên kho
  -h, --help          Hiện hướng dẫn này
`

function fmtBytes(n: number): string {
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

function fail(msg: string): never {
  console.error(`\n✖ ${msg}\n`)
  process.exit(1)
}

/** In tiến trình trên một dòng (chỉ khi chạy trong terminal). */
function progressLine(text: string): void {
  if (process.stdout.isTTY) process.stdout.write(`\r\x1b[2K${text}`)
}
function endProgress(): void {
  if (process.stdout.isTTY) process.stdout.write('\r\x1b[2K')
}

async function main(): Promise<void> {
  const { values: a } = parseArgs({
    options: {
      game: { type: 'string' },
      version: { type: 'string' },
      dir: { type: 'string' },
      exe: { type: 'string' },
      target: { type: 'string', default: 'local' },
      'cdn-root': { type: 'string' },
      'no-latest': { type: 'boolean', default: false },
      force: { type: 'boolean', default: false },
      'dry-run': { type: 'boolean', default: false },
      'set-latest': { type: 'string' },
      help: { type: 'boolean', short: 'h', default: false }
    }
  })

  if (a.help || (!a.game && !a.version && !a.dir && !a['set-latest'])) {
    console.log(HELP)
    return
  }
  if (!a.game || !GAME_ID_RE.test(a.game)) fail('--game phải là chữ thường/số/gạch ngang, ví dụ sky-raiders')

  const envFile = resolve(REPO_ROOT, '.env')
  if (existsSync(envFile)) process.loadEnvFile(envFile)

  let storage: Storage
  if (a.target === 'local') storage = new LocalStorage(a['cdn-root'] ?? resolve(REPO_ROOT, '.dev-cdn'))
  else if (a.target === 'r2') storage = R2Storage.fromEnv()
  else fail(`--target không hợp lệ: ${a.target} (dùng local hoặc r2)`)

  if (a['set-latest']) {
    await setLatest(storage, a.game, a['set-latest'])
    return
  }

  if (!a.version || !VERSION_RE.test(a.version)) fail('--version phải có dạng x.y.z, ví dụ 1.0.1')
  if (!a.dir) fail('Thiếu --dir (thư mục build của game)')
  const dir = resolve(a.dir)
  if (!(await stat(dir).catch(() => null))?.isDirectory()) fail(`Không tìm thấy thư mục: ${dir}`)

  const gameId = a.game
  const version = a.version
  const manifestKey = `games/${gameId}/${version}/manifest.json`
  const latestKey = `games/${gameId}/latest.json`

  console.log(`\nGame:     ${gameId}`)
  console.log(`Phiên bản: ${version}`)
  console.log(`Thư mục:  ${dir}`)
  console.log(`Kho:      ${storage.label}${a['dry-run'] ? '  [DRY RUN]' : ''}\n`)

  if (!a.force && (await storage.exists(manifestKey))) {
    fail(`Phiên bản ${version} của ${gameId} đã tồn tại. Tăng số phiên bản, hoặc dùng --force nếu thật sự muốn ghi đè.`)
  }

  // 1. Quét thư mục
  const { files: scanned, skipped } = await scanDir(dir)
  if (scanned.length === 0) fail('Thư mục build không có file nào.')
  if (skipped.length) console.log(`Bỏ qua (không phát hành): ${skipped.join(', ')}`)

  // 2. Xác định file chạy chính
  let executable = a.exe?.replaceAll('\\', '/')
  if (!executable) {
    const candidates = scanned
      .filter((f) => !f.path.includes('/') && f.path.toLowerCase().endsWith('.exe'))
      .filter((f) => !/^UnityCrashHandler/i.test(f.path))
    if (candidates.length !== 1) {
      fail(
        `Không tự xác định được file chạy chính (tìm thấy: ${candidates.map((c) => c.path).join(', ') || 'không có'}). Dùng --exe <file>.`
      )
    }
    executable = candidates[0]!.path
  }
  if (!scanned.some((f) => f.path === executable)) fail(`Không có file chạy ${executable} trong thư mục build`)

  // 3. Hash
  const totalSize = scanned.reduce((s, f) => s + f.size, 0)
  console.log(`Đang hash ${scanned.length} file (${fmtBytes(totalSize)})…`)
  const t0 = Date.now()
  const files: ManifestFile[] = await hashFiles(scanned, (done, total, bytes) =>
    progressLine(`  ${done}/${total} file · ${fmtBytes(bytes)} / ${fmtBytes(totalSize)}`)
  )
  endProgress()
  console.log(`  xong sau ${((Date.now() - t0) / 1000).toFixed(1)}s`)

  const manifest: GameManifest = {
    schemaVersion: 1,
    gameId,
    version,
    createdAt: new Date().toISOString(),
    executable,
    totalSize,
    files
  }

  // 4. So với kho: file nào đã có (cùng hash) thì không upload lại
  const unique = new Map<string, { file: ManifestFile; absPath: string }>()
  files.forEach((f, i) => unique.set(f.objectKey, { file: f, absPath: scanned[i]!.absPath }))
  const toUpload: { file: ManifestFile; absPath: string }[] = []
  for (const entry of unique.values()) {
    if (!(await storage.exists(entry.file.objectKey))) toUpload.push(entry)
  }
  const uploadBytes = toUpload.reduce((s, e) => s + e.file.size, 0)

  const previous = await storage.getJson<LatestPointer>(latestKey)
  console.log(`\nPhiên bản hiện tại trên kho: ${previous?.version ?? '(chưa có)'}`)
  console.log(`Cần upload:  ${toUpload.length} file · ${fmtBytes(uploadBytes)}`)
  console.log(`Dùng lại:    ${unique.size - toUpload.length} file · ${fmtBytes(totalSize - uploadBytes)} (đã có trên kho)`)

  if (a['dry-run']) {
    console.log('\nDry run: không upload gì.\n')
    return
  }

  // 5. Upload file nội dung (song song)
  if (toUpload.length) {
    console.log('')
    let done = 0
    let doneBytes = 0
    let next = 0
    const t1 = Date.now()
    const worker = async (): Promise<void> => {
      while (next < toUpload.length) {
        const e = toUpload[next++]!
        await storage.putFile(e.file.objectKey, e.absPath, { immutable: true })
        done++
        doneBytes += e.file.size
        const secs = (Date.now() - t1) / 1000
        progressLine(
          `Upload ${done}/${toUpload.length} · ${fmtBytes(doneBytes)} / ${fmtBytes(uploadBytes)} · ${fmtBytes(doneBytes / Math.max(secs, 0.001))}/s`
        )
      }
    }
    await Promise.all(Array.from({ length: Math.min(4, toUpload.length) }, worker))
    endProgress()
    console.log(`Đã upload ${toUpload.length} file (${fmtBytes(uploadBytes)})`)
  }

  // 6. Manifest, rồi mới đến con trỏ latest
  await storage.putJson(manifestKey, manifest, { immutable: true })
  console.log(`Đã ghi ${manifestKey}`)

  if (a['no-latest']) {
    console.log(`\n✔ Đã upload ${gameId} ${version} (chưa đặt làm bản mới nhất vì --no-latest)\n`)
    return
  }
  const pointer: LatestPointer = { gameId, version, manifestKey }
  await storage.putJson(latestKey, pointer, { immutable: false })
  console.log(`Đã ghi ${latestKey} → ${version}`)
  console.log(`\n✔ Phát hành xong ${gameId} ${version}\n`)
}

/** Trỏ latest.json về một phiên bản đã upload (dùng để rollback khi bản mới bị lỗi). */
async function setLatest(storage: Storage, gameId: string, version: string): Promise<void> {
  const manifestKey = `games/${gameId}/${version}/manifest.json`
  const manifest = await storage.getJson<GameManifest>(manifestKey)
  if (!manifest) fail(`Chưa có phiên bản ${version} của ${gameId} trên ${storage.label}`)
  const latestKey = `games/${gameId}/latest.json`
  const previous = await storage.getJson<LatestPointer>(latestKey)
  const pointer: LatestPointer = { gameId, version, manifestKey }
  await storage.putJson(latestKey, pointer, { immutable: false })
  console.log(`\n✔ ${gameId}: latest ${previous?.version ?? '(chưa có)'} → ${version}\n`)
}

main().catch((err: unknown) => fail(err instanceof Error ? err.message : String(err)))
