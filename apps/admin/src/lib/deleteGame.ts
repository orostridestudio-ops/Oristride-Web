import { api } from './api'
import { deleteGameRecord, type GameRow } from './content'

/** Xoá hẳn một game: dữ liệu game (kèm tin tức của game) → ảnh trên CDN. Không lấy lại được. */
export async function deleteGamePermanently(
  game: Pick<GameRow, 'id' | 'banner_url' | 'cover_url' | 'icon_url' | 'screenshots'>
): Promise<{ imageError: string | null }> {
  // 1. Dữ liệu game + tin tức của game; website thôi hiện game ngay.
  await deleteGameRecord(game.id)

  // 2. Ảnh của game (banner, cover, icon, screenshots) trên CDN.
  const urls = [game.banner_url, game.cover_url, game.icon_url, ...(game.screenshots ?? [])].filter((u): u is string => !!u)
  let imageError: string | null = null
  try {
    await api('media', { method: 'DELETE', body: JSON.stringify({ urls }) })
  } catch (err) {
    imageError = `Images on the CDN were not removed: ${(err as Error).message}`
  }
  return { imageError }
}
