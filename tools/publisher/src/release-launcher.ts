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
import { CDN_IS_LOCAL, CDN_ROOT, LAUNCHER_BUILD_DIR, PUBLIC_CDN_URL, REPO_ROOT } from './workdir.ts'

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

let storage: Storage
if (a.target === 'local') storage = new LocalStorage(a['cdn-root'] ?? CDN_ROOT)
else if (a.target === 'r2') {
  try {
    storage = R2Storage.fromEnv()
  } catch (err) {
    fail((err as Error).message)
  }
} else fail(`--target không hợp lệ: ${a.target}`)

// Launcher build ra sẽ tự cập nhật từ <ORO_CDN_URL>/launcher, nên phải upload đúng vào kho đó.
if (a.target === 'r2' && CDN_IS_LOCAL) {
  fail('Đang phát hành lên R2 nhưng ORO_CDN_URL trong .env chưa đặt (launcher sẽ trỏ về localhost). Đặt ORO_CDN_URL = địa chỉ công khai của bucket.')
}
if (a.target === 'local' && !CDN_IS_LOCAL) {
  fail(`ORO_CDN_URL đang là ${PUBLIC_CDN_URL} nhưng --target là local. Dùng --target r2, hoặc bỏ ORO_CDN_URL khỏi .env khi thử với dev-cdn.`)
}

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
  try {
    execSync(process.platform === 'win32' ? 'npm.cmd run dist -w @launcher/app' : 'npm run dist -w @launcher/app', {
      cwd: REPO_ROOT,
      stdio: 'inherit'
    })
  } catch {
    // Build hỏng thì trả số phiên bản về như cũ — chạy lại sẽ dùng đúng số này, không nhảy cóc.
    if (version !== current) {
      pkg.version = current
      writeFileSync(PKG, JSON.stringify(pkg, null, 2) + '\n')
    }
    fail(
      `Build file cài thất bại. Chưa upload gì, phiên bản giữ nguyên ${current}.\n` +
        '  Xem dòng bắt đầu bằng ⨯ ở phía trên để biết lý do:\n' +
        '  - "Response code 5xx", "ETIMEDOUT", "ECONNRESET": lỗi mạng khi tải công cụ build — đợi một lúc rồi chạy lại.\n' +
        `  - "EBUSY", "EPERM", "being used by another process": file trong ${LAUNCHER_BUILD_DIR} đang bị khoá —\n` +
        '    tắt launcher chạy từ thư mục win-unpacked, đóng Explorer đang mở thư mục đó, đợi diệt virus quét xong.'
    )
  }
}

const exe = `OrostrideLauncher-Setup-${version}.exe`
const files = [exe, `${exe}.blockmap`]
for (const f of [...files, 'latest.yml']) {
  if (!existsSync(resolve(LAUNCHER_BUILD_DIR, f))) fail(`Không thấy ${f} trong ${LAUNCHER_BUILD_DIR} — build có lỗi?`)
}
const latest = readFileSync(resolve(LAUNCHER_BUILD_DIR, 'latest.yml'), 'utf8')
if (!latest.includes(`version: ${version}`)) fail('dist/latest.yml không khớp phiên bản vừa build.')

console.log(`\nUpload lên ${storage.label} …`)
for (const f of files) {
  await storage.putFile(`launcher/${f}`, resolve(LAUNCHER_BUILD_DIR, f), { immutable: true })
  console.log(`  ✔ launcher/${f}`)
}
// latest.yml cuối cùng: người chơi chỉ thấy bản mới khi file cài đã lên đủ.
await storage.putFile('launcher/latest.yml', resolve(LAUNCHER_BUILD_DIR, 'latest.yml'), { immutable: false })
console.log('  ✔ launcher/latest.yml')
console.log(`\n✔ Đã phát hành Orostride Launcher ${version}. Launcher đã cài sẽ tự tải bản này lúc mở hoặc trong vòng 2 giờ.\n`)
