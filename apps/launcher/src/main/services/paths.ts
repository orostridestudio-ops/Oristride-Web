import { isAbsolute, resolve, sep } from 'node:path'

/**
 * Ghép đường dẫn tương đối lấy từ manifest vào thư mục cài, và từ chối mọi đường dẫn
 * thoát ra ngoài thư mục đó (`..`, đường dẫn tuyệt đối, ổ đĩa khác). Manifest đến từ mạng
 * nên không được tin tuyệt đối.
 */
export function safeJoin(root: string, relPath: string): string {
  if (!relPath || isAbsolute(relPath) || /^[a-zA-Z]:/.test(relPath) || relPath.includes('\0')) {
    throw new Error(`Đường dẫn không hợp lệ trong manifest: ${relPath}`)
  }
  const base = resolve(root)
  const full = resolve(base, relPath)
  if (!full.startsWith(base + sep)) throw new Error(`Đường dẫn thoát khỏi thư mục cài: ${relPath}`)
  return full
}

/** Tên thư mục an toàn trên Windows từ tên game. */
export function folderNameFor(title: string): string {
  const name = title.replace(/[<>:"/\\|?*\x00-\x1f]/g, '').replace(/[. ]+$/, '').trim()
  return name || 'Game'
}

/** Thư mục metadata của launcher bên trong thư mục game. */
export const META_DIR = '.oro'
