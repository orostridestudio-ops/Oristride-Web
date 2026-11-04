#!/usr/bin/env node
/**
 * Phát hành bản launcher mới để mọi người chơi TỰ CẬP NHẬT (không phải cài lại):
 *
 *   npm run release:launcher                    # tăng patch (0.1.0 → 0.1.1), build, upload lên dev-cdn
 *   npm run release:launcher -- --version 0.2.0
 *   npm run release:launcher -- --target r2     # upload lên Cloudflare R2
 *
 * Upload vào <kho>/launcher/: file cài .exe, .blockmap (để chỉ tải phần thay đổi) và latest.yml
 * (con trỏ bản mới nhất, upload cuối cùng). Launcher đã cài kiểm tra latest.yml lúc mở và mỗi 2 giờ.
 */
import { execSync } from 'node:child_process'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { LocalStorage, R2Storage, type Storage } from './storage.ts'

const REPO_ROOT = resolve(import.meta.dirname, '../../..')
const APP_DIR = resolve(REPO_ROOT, 'apps/launcher')
const PKG = resolve(APP_DIR, 'package.json')
const VERSION_RE = /^\d+\.\d+\.\d+$/

function fail(msg: string): never {
  console.error(`\n✖ ${msg}\n`)
  process.exit(1)
}

function bumpPatch(v: string): string {
  const [a, b, c] = v.split('.').map(Number)
  return `${a}.${b}.${(c ?? 0) + 1}`
}

const { values: a } = parseArgs({
  options: {
    version: { type: 'string' },
    target: { type: 'string', default: 'local' },
    'cdn-root': { type: 'string' },
    'skip-build': { type: 'boolean', default: false }
  }
})

const envFile = resolve(REPO_ROOT, '.env')
if (existsSync(envFile)) process.loadEnvFile(envFile)

let storage: Storage
if (a.target === 'local') storage = new LocalStorage(a['cdn-root'] ?? resolve(REPO_ROOT, '.dev-cdn'))
else if (a.target === 'r2') storage = R2Storage.fromEnv()
else fail(`--target không hợp lệ: ${a.target}`)

const pkg = JSON.parse(readFileSync(PKG, 'utf8')) as { version: string }
const current = pkg.version
const version = a['skip-build'] ? current : (a.version ?? bumpPatch(current))
if (!VERSION_RE.test(version)) fail(`--version phải có dạng x.y.z (nhận: ${version})`)

if (!a['skip-build']) {
  if (version !== current) {
    pkg.version = version
    writeFileSync(PKG, JSON.stringify(pkg, null, 2) + '\n')
    console.log(`Phiên bản launcher: ${current} → ${version}`)
  }
  console.log('Đang build file cài (mất khoảng 1 phút)…')
  execSync(process.platform === 'win32' ? 'npm.cmd run dist -w @launcher/app' : 'npm run dist -w @launcher/app', {
    cwd: REPO_ROOT,
    stdio: 'inherit'
  })
}

const exe = `OrostrideLauncher-Setup-${version}.exe`
const files = [exe, `${exe}.blockmap`]
for (const f of [...files, 'latest.yml']) {
  if (!existsSync(resolve(APP_DIR, 'dist', f))) fail(`Không thấy dist/${f} — build có lỗi?`)
}
const latest = readFileSync(resolve(APP_DIR, 'dist/latest.yml'), 'utf8')
if (!latest.includes(`version: ${version}`)) fail('dist/latest.yml không khớp phiên bản vừa build.')

console.log(`\nUpload lên ${storage.label} …`)
for (const f of files) {
  await storage.putFile(`launcher/${f}`, resolve(APP_DIR, 'dist', f), { immutable: true })
  console.log(`  ✔ launcher/${f}`)
}
// latest.yml cuối cùng: người chơi chỉ thấy bản mới khi file cài đã lên đủ.
await storage.putFile('launcher/latest.yml', resolve(APP_DIR, 'dist/latest.yml'), { immutable: false })
console.log('  ✔ launcher/latest.yml')
console.log(`\n✔ Đã phát hành Orostride Launcher ${version}. Launcher đã cài sẽ tự tải bản này lúc mở hoặc trong vòng 2 giờ.\n`)
