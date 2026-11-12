import type { GameInfo, InstallState } from '@shared/catalog'
import { isBusy } from './installStatus'

/** Game trong Library: đã cài, đang tải, hoặc được đánh dấu yêu thích. */
export function isInLibrary(game: GameInfo, state: InstallState | undefined, favorites: Set<string>): boolean {
  return favorites.has(game.id) || Boolean(state?.installedVersion) || isBusy(state?.status)
}

/**
 * Xếp game của người chơi: vừa chơi trước (mới nhất lên đầu), rồi game đã cài / đang tải,
 * rồi game chưa cài; cùng nhóm thì theo tên.
 */
export function sortByRecent(games: GameInfo[], installs: Record<string, InstallState | undefined>): GameInfo[] {
  const rank = (g: GameInfo): number => {
    const s = installs[g.id]
    return s?.installedVersion || isBusy(s?.status) ? 0 : 1
  }
  return [...games].sort((a, b) => {
    const pa = installs[a.id]?.lastPlayedAt ?? ''
    const pb = installs[b.id]?.lastPlayedAt ?? ''
    if (pa !== pb) return pb.localeCompare(pa)
    return rank(a) - rank(b) || a.title.localeCompare(b.title)
  })
}
