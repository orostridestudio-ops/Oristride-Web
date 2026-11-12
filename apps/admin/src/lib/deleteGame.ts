import { api, deleteAllReleases, listReleases, type CleanupResult } from './releases'
import { deleteGameRecord, type GameRow } from './content'

/**
 * Xoá hẳn một game: bản build trên R2 → dữ liệu game (kèm tin tức của game) → ảnh trên CDN.
 * Không lấy lại được.
 */
export async function deleteGamePermanently(
  game: Pick<GameRow, 'id' | 'banner_url' | 'cover_url' | 'icon_url' | 'screenshots'>
): Promise<{ cleanup: CleanupResult | null; imageError: string | null }> {
  // 1. Bản build trên R2 (Worker dọn luôn file không còn game nào dùng).
  const { releases } = await listReleases(game.id)
  const cleanup = releases.length ? await deleteAllReleases(game.id) : null

  // 2. Dữ liệu game + tin tức của game; launcher và website thôi hiện game ngay.
  try {
    await deleteGameRecord(game.id)
  } catch (err) {
    throw new Error(`Builds were deleted, but removing the game failed: ${(err as Error).message}`)
  }

  // 3. Ảnh của game (banner, cover, icon, screenshots) trên CDN.
  const urls = [game.banner_url, game.cover_url, game.icon_url, ...(game.screenshots ?? [])].filter((u): u is string => !!u)
  let imageError: string | null = null
  try {
    await api('media', { method: 'DELETE', body: JSON.stringify({ urls }) })
  } catch (err) {
    imageError = `Images on the CDN were not removed: ${(err as Error).message}`
  }
  return { cleanup, imageError }
}
