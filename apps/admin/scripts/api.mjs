// Chạy Worker (API phát hành) trên máy ở cổng 8787, với R2 GIẢ LẬP (không đụng bucket thật).
// Dữ liệu giả lập để ngoài dự án: <ORO_WORK_DIR>/wrangler. CMS dev (npm run admin) gọi /api qua proxy.
//   npm.cmd run api -w @launcher/admin
import { execSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { REPO_ROOT, WORK_DIR } from '../../../tools/publisher/src/workdir.ts'

const appDir = join(import.meta.dirname, '..')
const state = join(WORK_DIR ?? join(REPO_ROOT, '.dev-cdn'), 'wrangler')
const run = (cmd) => execSync(cmd, { cwd: appDir, stdio: 'inherit' })

if (!existsSync(join(appDir, 'dist', 'index.html'))) run('npx vite build')
console.log(`R2 giả lập: ${state}`)
// Trên máy: dọn file ngay khi xoá (bản thật giữ file mới upload 24 giờ).
run(`npx wrangler dev --port 8787 --persist-to "${state}" --var GC_GRACE_HOURS:0 --var CDN_URL:http://localhost:8787`)
