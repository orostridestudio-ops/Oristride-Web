import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { app, BrowserWindow } from 'electron'
import { IPC } from '@shared/ipc'

/**
 * Game người chơi đánh dấu yêu thích — lưu ở userData/favorites.json, chỉ trên máy này.
 * Library = game đã cài / đang tải + game yêu thích.
 */

const file = (): string => join(app.getPath('userData'), 'favorites.json')

let cache: string[] | null = null

async function load(): Promise<string[]> {
  if (cache) return cache
  try {
    const data = JSON.parse(await readFile(file(), 'utf8')) as { gameIds?: unknown }
    cache = Array.isArray(data.gameIds) ? data.gameIds.filter((x): x is string => typeof x === 'string') : []
  } catch {
    cache = []
  }
  return cache
}

async function save(ids: string[]): Promise<void> {
  cache = ids
  await mkdir(app.getPath('userData'), { recursive: true })
  await writeFile(file() + '.tmp', JSON.stringify({ gameIds: ids }, null, 2))
  await rename(file() + '.tmp', file())
  for (const w of BrowserWindow.getAllWindows()) w.webContents.send(IPC.libraryFavoritesChanged, ids)
}

export async function getFavorites(): Promise<string[]> {
  return [...(await load())]
}

export async function setFavorite(gameId: string, favorite: boolean): Promise<string[]> {
  const ids = await load()
  const has = ids.includes(gameId)
  if (favorite !== has) await save(favorite ? [...ids, gameId] : ids.filter((x) => x !== gameId))
  return getFavorites()
}

/**
 * Lần đầu chạy bản không còn tài khoản: game người chơi từng bấm "Get" (Library cũ, còn trong
 * catalog-cache.json) thành game yêu thích, để Library không mất game nào.
 */
export async function importOldLibrary(gameIds: string[]): Promise<void> {
  try {
    await readFile(file())
    return // đã có favorites.json → đã chuyển rồi
  } catch {
    await save([...new Set(gameIds)])
  }
}
