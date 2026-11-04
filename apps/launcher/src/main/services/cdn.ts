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
    throw new CdnError('Không kết nối được máy chủ game. Kiểm tra mạng rồi thử lại.')
  }
  if (res.status === 404) throw new CdnError(`Máy chủ chưa có dữ liệu: ${key}`)
  if (!res.ok) throw new CdnError(`Máy chủ trả lỗi ${res.status} khi đọc ${key}`)
  return (await res.json()) as T
}

export async function fetchLatest(gameId: string): Promise<LatestPointer> {
  try {
    return await getJson<LatestPointer>(`games/${gameId}/latest.json`)
  } catch (err) {
    if (err instanceof CdnError && err.message.startsWith('Máy chủ chưa có dữ liệu')) {
      throw new CdnError('Game này chưa có bản phát hành nào để tải.')
    }
    throw err
  }
}

export async function fetchManifest(pointer: LatestPointer): Promise<GameManifest> {
  const m = await getJson<GameManifest>(pointer.manifestKey, 30_000)
  if (m.schemaVersion !== 1) throw new CdnError(`Manifest phiên bản ${m.schemaVersion} chưa được hỗ trợ — hãy cập nhật launcher.`)
  if (m.gameId !== pointer.gameId || m.version !== pointer.version) throw new CdnError('Manifest không khớp với latest.json')
  return m
}
