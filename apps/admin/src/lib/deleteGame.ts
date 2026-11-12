import { api, deleteAllReleases, listReleases, type CleanupResult } from './releases'
import { supabase, type GameRow } from './supabase'

const MIGRATION = 'supabase/migrations/20261105000000_delete_game.sql'

/** Link ảnh công khai của bucket `media` → đường dẫn trong bucket (ảnh ở nơi khác thì bỏ qua). */
function mediaPath(url: string | null | undefined): string | null {
  const marker = '/storage/v1/object/public/media/'
  const i = url?.indexOf(marker) ?? -1
  return url && i >= 0 ? decodeURIComponent(url.slice(i + marker.length).split('?')[0]!) : null
}

/**
 * Xoá hẳn một game: bản build trên R2 → dữ liệu trên Supabase (game, tin tức, người sở hữu) → ảnh.
 * Không lấy lại được.
 */
export async function deleteGamePermanently(game: GameRow): Promise<{ cleanup: CleanupResult | null; imageError: string | null }> {
  // 0. Hàm SQL đã được cài chưa? Gọi thử với id không tồn tại: có hàm → lỗi "not found".
  const probe = await supabase.rpc('delete_game', { p_id: '__probe__' })
  if (probe.error?.code !== 'P0002') {
    if (probe.error?.code === 'PGRST202' || /function/i.test(probe.error?.message ?? '')) {
      throw new Error(`Supabase is not set up for deleting games yet. Run ${MIGRATION} in Supabase → SQL Editor, then try again.`)
    }
    throw new Error(probe.error?.message ?? 'Unexpected response from Supabase.')
  }

  // 1. Bản build trên R2 (Worker dọn luôn file không còn game nào dùng).
  const { releases } = await listReleases(game.id)
  const cleanup = releases.length ? await deleteAllReleases(game.id) : null

  // 2. Supabase: tin tức + người sở hữu + dòng game, trong một transaction.
  const { error } = await supabase.rpc('delete_game', { p_id: game.id })
  if (error) throw new Error(`Builds were deleted, but removing the game failed: ${error.message}`)

  // 3. Ảnh của game (banner, cover, screenshots) trong Storage.
  // Ảnh trên CDN (R2) xoá qua Worker; ảnh cũ còn trong Supabase Storage xoá như trước.
  const urls = [game.banner_url, game.cover_url, game.icon_url, ...(game.screenshots ?? [])].filter((u): u is string => !!u)
  let imageError: string | null = null
  try {
    await api('media', { method: 'DELETE', body: JSON.stringify({ urls }) })
  } catch (err) {
    imageError = `Images on the CDN were not removed: ${(err as Error).message}`
  }
  const paths = urls.map(mediaPath).filter((p): p is string => !!p)
  if (paths.length) {
    const res = await supabase.storage.from('media').remove(paths)
    // remove() không báo lỗi khi RLS chặn — chỉ trả về ít file hơn. So số lượng để không im lặng.
    if (res.error) imageError = res.error.message
    else if ((res.data?.length ?? 0) < paths.length) {
      imageError = `${paths.length - (res.data?.length ?? 0)} image(s) were not removed (run ${MIGRATION} again in the SQL Editor).`
    }
  }
  return { cleanup, imageError }
}
