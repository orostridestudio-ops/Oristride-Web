import { mkdir, readFile, statfs, writeFile } from 'node:fs/promises'
import { join, parse } from 'node:path'
import { app, dialog, type BrowserWindow } from 'electron'
import type { AppSettings } from '@shared/ipc'

interface StoredSettings {
  installRoot?: string
  closeToTray?: boolean
}

const file = (): string => join(app.getPath('userData'), 'settings.json')

export function defaultInstallRoot(): string {
  if (process.platform === 'win32') return join(process.env.SystemDrive ?? 'C:', '\\', 'Orostride Games')
  return join(app.getPath('home'), 'Orostride Games')
}

let cache: StoredSettings | null = null

async function load(): Promise<StoredSettings> {
  if (cache) return cache
  try {
    cache = JSON.parse(await readFile(file(), 'utf8')) as StoredSettings
  } catch {
    cache = {}
  }
  return cache
}

async function save(next: StoredSettings): Promise<void> {
  cache = next
  await mkdir(app.getPath('userData'), { recursive: true })
  await writeFile(file(), JSON.stringify(next, null, 2))
}

export async function getInstallRoot(): Promise<string> {
  return (await load()).installRoot ?? defaultInstallRoot()
}

/** Đọc đồng bộ từ cache (đã nạp lúc khởi động) — dùng trong sự kiện đóng cửa sổ. */
export function closeToTraySync(): boolean {
  return cache?.closeToTray ?? true
}

/** Dung lượng trống của ổ chứa `dir` (đi ngược lên thư mục cha gần nhất đang tồn tại). */
export async function freeBytesAt(dir: string): Promise<number | null> {
  let current = dir
  for (;;) {
    try {
      const s = await statfs(current)
      return s.bavail * s.bsize
    } catch {
      const parent = parse(current).dir
      if (!parent || parent === current) return null
      current = parent
    }
  }
}

export async function getSettings(): Promise<AppSettings> {
  const s = await load()
  const installRoot = s.installRoot ?? defaultInstallRoot()
  return { installRoot, freeBytes: await freeBytesAt(installRoot), closeToTray: s.closeToTray ?? true }
}

export async function updateSettings(patch: Partial<Pick<AppSettings, 'closeToTray'>>): Promise<AppSettings> {
  const next = { ...(await load()) }
  if (typeof patch.closeToTray === 'boolean') next.closeToTray = patch.closeToTray
  await save(next)
  return getSettings()
}

/** Hộp thoại chọn một thư mục. */
export async function pickFolder(win: BrowserWindow | null, defaultPath: string, title: string): Promise<string | null> {
  const opts = {
    title,
    defaultPath,
    properties: ['openDirectory', 'createDirectory'] as Array<'openDirectory' | 'createDirectory'>
  }
  const result = win ? await dialog.showOpenDialog(win, opts) : await dialog.showOpenDialog(opts)
  return result.canceled || !result.filePaths[0] ? null : result.filePaths[0]
}

/** Đổi thư mục cài mặc định. Chỉ ảnh hưởng game cài mới; game đã cài giữ nguyên chỗ cũ. */
export async function chooseInstallRoot(win: BrowserWindow | null): Promise<AppSettings> {
  const picked = await pickFolder(win, await getInstallRoot(), 'Chọn thư mục cài game mặc định')
  if (picked) await save({ ...(await load()), installRoot: picked })
  return getSettings()
}

/** Nạp settings vào cache lúc khởi động. */
export async function initSettings(): Promise<void> {
  await load()
}
