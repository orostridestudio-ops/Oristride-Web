import { mkdir, readFile, statfs, writeFile } from 'node:fs/promises'
import { join, parse } from 'node:path'
import { app, dialog, type BrowserWindow } from 'electron'
import type { AppSettings } from '@shared/ipc'

interface StoredSettings {
  installRoot?: string
}

const file = (): string => join(app.getPath('userData'), 'settings.json')

function defaultInstallRoot(): string {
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
  const installRoot = await getInstallRoot()
  return { installRoot, freeBytes: await freeBytesAt(installRoot) }
}

/** Mở hộp thoại chọn thư mục. Chỉ ảnh hưởng tới game cài mới; game đã cài giữ nguyên chỗ cũ. */
export async function chooseInstallRoot(win: BrowserWindow | null): Promise<AppSettings> {
  const current = await getInstallRoot()
  const opts = {
    title: 'Chọn thư mục cài game',
    defaultPath: current,
    properties: ['openDirectory', 'createDirectory'] as Array<'openDirectory' | 'createDirectory'>
  }
  const result = win ? await dialog.showOpenDialog(win, opts) : await dialog.showOpenDialog(opts)
  if (!result.canceled && result.filePaths[0]) {
    await save({ ...(await load()), installRoot: result.filePaths[0] })
  }
  return getSettings()
}
