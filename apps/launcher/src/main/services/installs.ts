import type { InstallState } from '@shared/catalog'
import { getGames } from './catalog'

/**
 * Trạng thái cài đặt từng game.
 * Khung MVP: chưa có game nào được cài. Bước sau: đọc installs.json trong
 * app.getPath('userData'), so với manifest đã cài, và nối với module downloader/patcher.
 */
export async function getInstallStates(): Promise<InstallState[]> {
  const games = await getGames()
  return games.map((g) => ({ gameId: g.id, status: 'not-installed' }))
}
