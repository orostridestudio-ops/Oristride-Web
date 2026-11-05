/**
 * Quy tắc phát hành bản build — dùng chung cho CLI publisher và CMS web, để hai đường
 * phát hành luôn tạo ra manifest giống nhau. File này không import gì (Node chạy trực tiếp được).
 */

/** Thư mục Unity tạo ra khi build nhưng không được phát hành cho người chơi. */
export const EXCLUDED_DIRS = [/_BurstDebugInformation_DoNotShip$/i, /_BackUpThisFolder_ButDontShipItWithYourGame$/i]
export const EXCLUDED_FILES = [/^\.DS_Store$/, /^Thumbs\.db$/i, /^desktop\.ini$/i]

export const GAME_ID_RE = /^[a-z0-9][a-z0-9-]{1,48}$/
export const VERSION_RE = /^\d+\.\d+\.\d+(?:[-+][0-9A-Za-z.-]+)?$/
export const SHA256_RE = /^[0-9a-f]{64}$/

/** Khoá lưu nội dung file theo hash: files/ab/abcdef… */
export function objectKeyFor(sha256: string): string {
  return `files/${sha256.slice(0, 2)}/${sha256}`
}

/** true nếu đường dẫn tương đối (dấu `/`) nằm trong thư mục / là file không phát hành. */
export function isExcluded(relPath: string): boolean {
  const parts = relPath.split('/')
  const name = parts[parts.length - 1]!
  if (EXCLUDED_FILES.some((re) => re.test(name))) return true
  return parts.slice(0, -1).some((dir) => EXCLUDED_DIRS.some((re) => re.test(dir)))
}

/** Đường dẫn trong manifest phải tương đối, không thoát ra ngoài thư mục game. */
export function isSafeRelPath(p: string): boolean {
  if (!p || p.startsWith('/') || p.includes('\\') || /^[a-zA-Z]:/.test(p)) return false
  return p.split('/').every((s) => s !== '' && s !== '.' && s !== '..')
}

/** Các file .exe ở thư mục gốc có thể là file chạy chính (bỏ UnityCrashHandler). */
export function executableCandidates(paths: string[]): string[] {
  return paths.filter((p) => !p.includes('/') && p.toLowerCase().endsWith('.exe') && !/^UnityCrashHandler/i.test(p))
}

/** 1.0.9 → 1.0.10; không đúng dạng x.y.z thì trả chuỗi rỗng. */
export function nextPatch(version: string | null | undefined): string {
  const m = /^(\d+)\.(\d+)\.(\d+)/.exec(version ?? '')
  return m ? `${m[1]}.${m[2]}.${Number(m[3]) + 1}` : ''
}

/** So sánh phiên bản x.y.z (phần đuôi -beta… bỏ qua). Dùng để sắp xếp danh sách phiên bản. */
export function compareVersions(a: string, b: string): number {
  const pa = a.split(/[-+]/)[0]!.split('.').map(Number)
  const pb = b.split(/[-+]/)[0]!.split('.').map(Number)
  for (let i = 0; i < 3; i++) {
    const d = (pa[i] ?? 0) - (pb[i] ?? 0)
    if (d) return d
  }
  return a.localeCompare(b)
}
