/**
 * Phát hành bản cập nhật launcher từ CMS: nhận 3 file do `npm.cmd run dist` tạo ra
 * (OrostrideLauncher-Setup-x.y.z.exe, .blockmap, latest.yml), kiểm tra chúng khớp nhau,
 * upload file cài trước rồi mới đổi latest.yml — launcher đã cài tự cập nhật lên bản này.
 */
import { createSHA512 } from 'hash-wasm'
import { compareVersions, VERSION_RE } from '@shared/publishRules'
import { api, uploadFile } from './releases'

export interface LauncherVersion {
  version: string
  size: number
  uploaded: string
  blockmap: boolean
}

export const launcherInfo = (): Promise<{ current: string | null; versions: LauncherVersion[] }> => api('launcher')

export const deleteLauncherVersion = (version: string): Promise<{ freedBytes: number }> =>
  api(`launcher/versions/${encodeURIComponent(version)}`, { method: 'DELETE' })

export interface LauncherBuild {
  version: string
  yml: string
  exe: File
  blockmap: File | null
  sha512: string
}

function field(yml: string, re: RegExp): string | undefined {
  return re.exec(yml)?.[1]
}

/**
 * Từ các file người dùng chọn / kéo vào (thường là cả thư mục builds/launcher): tìm latest.yml
 * và file cài nó trỏ tới. Báo lỗi dễ hiểu nếu thiếu hoặc lệch nhau.
 */
export async function pickLauncherBuild(files: File[]): Promise<LauncherBuild> {
  const byName = new Map(files.map((f) => [f.name, f]))
  const ymlFile = byName.get('latest.yml')
  if (!ymlFile) throw new Error('latest.yml not found. Choose the launcher build folder (it contains latest.yml and the Setup .exe).')
  const yml = await ymlFile.text()
  const version = field(yml, /^version:\s*'?([^'\s]+)'?\s*$/m)
  const path = field(yml, /^path:\s*'?([^'\s]+)'?\s*$/m)
  const sha512 = field(yml, /^sha512:\s*'?([^'\s]+)'?\s*$/m)
  const size = Number(field(yml, /^\s+size:\s*(\d+)\s*$/m))
  if (!version || !VERSION_RE.test(version) || !path || !sha512 || !size) throw new Error('latest.yml does not look like a launcher build.')
  if (path !== `OrostrideLauncher-Setup-${version}.exe`)
    throw new Error(`latest.yml points to ${path}, which is not an Orostride Launcher installer.`)
  const exe = byName.get(path)
  if (!exe) throw new Error(`${path} is missing. Choose all files from the same build.`)
  if (exe.size !== size) throw new Error(`${path} has a different size than latest.yml says. Rebuild, then try again.`)
  return { version, yml, exe, blockmap: byName.get(`${path}.blockmap`) ?? null, sha512 }
}

/** sha512 base64 (cách electron-updater ghi trong latest.yml). */
async function sha512Base64(file: File, onBytes: (n: number) => void, signal: AbortSignal): Promise<string> {
  const h = await createSHA512()
  h.init()
  const CHUNK = 8 * 1024 * 1024
  for (let off = 0; off < file.size; off += CHUNK) {
    if (signal.aborted) throw new DOMException('Cancelled', 'AbortError')
    const buf = new Uint8Array(await file.slice(off, off + CHUNK).arrayBuffer())
    h.update(buf)
    onBytes(buf.byteLength)
  }
  const bin = h.digest('binary')
  let s = ''
  for (const b of bin) s += String.fromCharCode(b)
  return btoa(s)
}

export type LauncherStage = 'verifying' | 'uploading' | 'publishing'

export async function publishLauncher(opts: {
  build: LauncherBuild
  current: string | null
  signal: AbortSignal
  onProgress: (stage: LauncherStage, done: number, total: number) => void
}): Promise<void> {
  const { build, signal } = opts
  if (opts.current && compareVersions(build.version, opts.current) <= 0) {
    throw new Error(`This build is ${build.version}, but players already have ${opts.current}. Build a higher version.`)
  }

  // 1. File cài đúng là file latest.yml mô tả (tránh trộn file của 2 lần build).
  let read = 0
  const got = await sha512Base64(build.exe, (n) => opts.onProgress('verifying', (read += n), build.exe.size), signal)
  if (got !== build.sha512) throw new Error('The installer does not match latest.yml (different build). Rebuild, then try again.')

  // 2. Upload file cài + blockmap (blockmap giúp lần cập nhật sau chỉ tải phần thay đổi).
  const files = [build.exe, ...(build.blockmap ? [build.blockmap] : [])]
  const total = files.reduce((s, f) => s + f.size, 0)
  let sent = 0
  for (const f of files) {
    await uploadFile(`launcher/files/${encodeURIComponent(f.name)}`, f, (n) => opts.onProgress('uploading', (sent += n), total), signal)
  }

  // 3. latest.yml cuối cùng: launcher của người chơi chỉ thấy bản mới khi file cài đã lên đủ.
  opts.onProgress('publishing', 0, 0)
  await api('launcher/latest', { method: 'PUT', body: JSON.stringify({ yml: build.yml }), signal })
}
