// Build file cài launcher vào thư mục build ngoài dự án (ORO_WORK_DIR trong .env), không vào apps/launcher/dist.
//   node scripts/dist.mjs          → file cài NSIS
//   node scripts/dist.mjs --dir    → chỉ thư mục chạy được (win-unpacked), không đóng gói
import { execSync } from 'node:child_process'
import { join } from 'node:path'
import { LAUNCHER_BUILD_DIR } from '../../../tools/publisher/src/workdir.ts'

const appDir = join(import.meta.dirname, '..')
const extra = process.argv.slice(2).join(' ')
const run = (cmd) => execSync(cmd, { cwd: appDir, stdio: 'inherit' })

console.log(`Thư mục build: ${LAUNCHER_BUILD_DIR}`)
run('npx electron-vite build')
run(`npx electron-builder --win ${extra} "--config.directories.output=${LAUNCHER_BUILD_DIR}"`)
console.log(`\n✔ Xong: ${LAUNCHER_BUILD_DIR}`)
