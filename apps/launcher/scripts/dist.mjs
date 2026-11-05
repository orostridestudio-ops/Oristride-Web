// Build file cài launcher vào thư mục build ngoài dự án (ORO_WORK_DIR trong .env), không vào apps/launcher/dist.
//   node scripts/dist.mjs          → file cài NSIS
//   node scripts/dist.mjs --dir    → chỉ thư mục chạy được (win-unpacked), không đóng gói
// Launcher build ra sẽ tải game và bản cập nhật từ ORO_CDN_URL (.env), mặc định dev-cdn http://localhost:8080.
import { execSync } from 'node:child_process'
import { join } from 'node:path'
import { LAUNCHER_BUILD_DIR, PUBLIC_CDN_URL } from '../../../tools/publisher/src/workdir.ts'

const appDir = join(import.meta.dirname, '..')
const extra = process.argv.slice(2).join(' ')
const run = (cmd) => execSync(cmd, { cwd: appDir, stdio: 'inherit' })

console.log(`Thư mục build: ${LAUNCHER_BUILD_DIR}`)
console.log(`Kho game:      ${PUBLIC_CDN_URL}`)
run('npx electron-vite build')
run(
  `npx electron-builder --win ${extra} "--config.directories.output=${LAUNCHER_BUILD_DIR}" "--config.publish.url=${PUBLIC_CDN_URL}/launcher"`
)
console.log(`\n✔ Xong: ${LAUNCHER_BUILD_DIR}`)
