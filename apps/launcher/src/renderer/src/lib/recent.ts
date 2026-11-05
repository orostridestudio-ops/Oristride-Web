import type { GameInfo, InstallState } from '@shared/catalog'
import { isBusy } from './installStatus'

/** Game người chơi đang có: đã sở hữu, đã cài, hoặc đang tải. */
export function isInLibrary(game: GameInfo, state?: InstallState): boolean {
  return game.owned || Boolean(state?.installedVersion) || isBusy(state?.status)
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
