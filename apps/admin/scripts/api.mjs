// Chạy Worker (API của CMS) trên máy ở cổng 8787, với R2 GIẢ LẬP (không đụng bucket thật).
// Dữ liệu giả lập để ngoài dự án: <ORO_WORK_DIR>/wrangler. CMS dev (npm run admin) gọi /api qua proxy.
//   npm.cmd run api -w @launcher/admin
import { execSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { join, resolve } from 'node:path'

// Thư mục dữ liệu dev ngoài dự án: ORO_WORK_DIR trong .env ở gốc repo (không đặt = .dev-cdn trong repo).
const REPO_ROOT = resolve(import.meta.dirname, '../../..')
if (existsSync(join(REPO_ROOT, '.env'))) process.loadEnvFile(join(REPO_ROOT, '.env'))
const WORK_DIR = process.env.ORO_WORK_DIR ? resolve(process.env.ORO_WORK_DIR) : null

const appDir = join(import.meta.dirname, '..')
const state = join(WORK_DIR ?? join(REPO_ROOT, '.dev-cdn'), 'wrangler')
const run = (cmd) => execSync(cmd, { cwd: appDir, stdio: 'inherit' })

if (!existsSync(join(appDir, 'dist', 'index.html'))) run('npx vite build')
console.log(`R2 giả lập: ${state}`)
run(`npx wrangler dev --port 8787 --persist-to "${state}" --var CDN_URL:http://localhost:8787`)
