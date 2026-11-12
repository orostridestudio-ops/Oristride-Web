import type { GameManifest, LatestPointer } from '@shared/manifest'
import { CDN_URL } from './config'

export class CdnError extends Error {}

export function cdnUrl(key: string): string {
  return `${CDN_URL}/${key.split('/').map(encodeURIComponent).join('/')}`
}

async function getJson<T>(key: string, timeoutMs = 10_000): Promise<T> {
  let res: Response
  try {
    res = await fetch(cdnUrl(key), { signal: AbortSignal.timeout(timeoutMs), cache: 'no-store' })
  } catch {
    throw new CdnError('Can\'t reach the game server. Check your connection and try again.')
  }
  if (res.status === 404) throw new CdnError(`Not found on server: ${key}`)
  if (!res.ok) throw new CdnError(`Server returned ${res.status} for ${key}`)
  return (await res.json()) as T
}

export async function fetchLatest(gameId: string): Promise<LatestPointer> {
  try {
    return await getJson<LatestPointer>(`games/${gameId}/latest.json`)
  } catch (err) {
    if (err instanceof CdnError && err.message.startsWith('Not found on server')) {
      throw new CdnError('This game has no downloadable release yet.')
    }
    throw err
  }
}

/**
 * Manifest của một phiên bản không bao giờ đổi (đăng bản mới = file manifest mới) → tải một lần rồi giữ trong bộ nhớ.
 * Trước đây mỗi lần làm mới (5 phút/lần) launcher tải lại manifest (~40 KB/game) dù không có gì thay đổi.
 */
const manifestCache = new Map<string, GameManifest>()

export async function fetchManifest(pointer: LatestPointer): Promise<GameManifest> {
  const cached = manifestCache.get(pointer.manifestKey)
  if (cached) return cached
  const m = await getJson<GameManifest>(pointer.manifestKey, 30_000)
  if (m.schemaVersion !== 1) throw new CdnError(`Manifest version ${m.schemaVersion} is not supported — please update the launcher.`)
  if (m.gameId !== pointer.gameId || m.version !== pointer.version) throw new CdnError('Manifest does not match latest.json')
  manifestCache.set(pointer.manifestKey, m)
  return m
}
