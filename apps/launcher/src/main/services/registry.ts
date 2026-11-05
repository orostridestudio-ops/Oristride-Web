import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { app } from 'electron'
import type { GameManifest } from '@shared/manifest'
import { META_DIR } from './paths'

/** Một game đã cài trên máy. Lưu ở userData/installs.json. */
export interface InstallRecord {
  gameId: string
  version: string
  installPath: string
  size: number
  installedAt: string
  /** Shortcut ngoài Desktop do launcher tạo (xoá khi gỡ game). */
  shortcutPath?: string
  /** Lần mở game gần nhất (ISO) — để xếp game vừa chơi lên đầu. */
  lastPlayedAt?: string
}

type Registry = Record<string, InstallRecord>

const file = (): string => join(app.getPath('userData'), 'installs.json')
let cache: Registry | null = null

async function load(): Promise<Registry> {
  if (cache) return cache
  try {
    cache = JSON.parse(await readFile(file(), 'utf8')) as Registry
  } catch {
    cache = {}
  }
  return cache
}

async function save(reg: Registry): Promise<void> {
  cache = reg
  await mkdir(app.getPath('userData'), { recursive: true })
  const tmp = file() + '.tmp'
  await writeFile(tmp, JSON.stringify(reg, null, 2))
  await rename(tmp, file())
}

export async function getRecord(gameId: string): Promise<InstallRecord | undefined> {
  return (await load())[gameId]
}

export async function setRecord(rec: InstallRecord): Promise<void> {
  await save({ ...(await load()), [rec.gameId]: rec })
}

export async function removeRecord(gameId: string): Promise<void> {
  const reg = { ...(await load()) }
  delete reg[gameId]
  await save(reg)
}

/** Manifest của bản đang cài, lưu trong <thư mục game>/.oro/manifest.json */
export const installedManifestPath = (installPath: string): string => join(installPath, META_DIR, 'manifest.json')

export async function readInstalledManifest(installPath: string): Promise<GameManifest | null> {
  try {
    return JSON.parse(await readFile(installedManifestPath(installPath), 'utf8')) as GameManifest
  } catch {
    return null
  }
}

export async function writeInstalledManifest(installPath: string, manifest: GameManifest): Promise<void> {
  const dest = installedManifestPath(installPath)
  await mkdir(join(installPath, META_DIR), { recursive: true })
  await writeFile(dest + '.tmp', JSON.stringify(manifest))
  await rename(dest + '.tmp', dest)
}
