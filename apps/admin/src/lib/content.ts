import type { GameRecord, NewsRecord } from '@shared/content'
import { api } from './releases'

/**
 * Game và tin tức của CMS — lưu qua Worker (bucket riêng orostride-cms). Mỗi lần lưu, Worker sinh lại
 * catalog/games.json + catalog/news.json trên CDN, nên launcher và website thấy ngay.
 * Lưu kèm updated_at của bản đã mở: bị tab khác / người khác sửa trước thì Worker từ chối (409).
 */

export type GameRow = GameRecord
export type NewsRow = NewsRecord
export { newsStatus } from '@shared/content'

/** Bản nháp đang sửa trên CMS: chưa có updated_at nếu là bản mới. */
export type GameDraft = Omit<GameRow, 'updated_at'> & { updated_at?: string }
export type NewsDraft = Omit<NewsRow, 'id' | 'updated_at'> & { id?: string; updated_at?: string }

export const listGames = async (): Promise<GameRow[]> =>
  (await api<GameRow[]>('content/games')).sort((a, b) => a.sort_order - b.sort_order || a.title.localeCompare(b.title))

export const getGame = (id: string): Promise<GameRow> => api(`content/games/${encodeURIComponent(id)}`)

/** Tạo mới (updated_at chưa có) hoặc lưu đè bản đã mở. */
export const saveGame = (g: GameDraft): Promise<GameRow> =>
  api(`content/games/${encodeURIComponent(g.id)}`, {
    method: 'PUT',
    body: JSON.stringify({ record: g, expectedUpdatedAt: g.updated_at ?? null })
  })

/** Xoá dữ liệu game (kèm tin tức của game). Bản build và ảnh xoá riêng — xem deleteGame.ts. */
export const deleteGameRecord = (id: string): Promise<{ deletedNews: number }> =>
  api(`content/games/${encodeURIComponent(id)}`, { method: 'DELETE' })

export const listNews = async (): Promise<NewsRow[]> =>
  (await api<NewsRow[]>('content/news')).sort((a, b) => Date.parse(b.published_at) - Date.parse(a.published_at))

export const getNews = (id: string): Promise<NewsRow> => api(`content/news/${encodeURIComponent(id)}`)

export const saveNews = (n: NewsDraft): Promise<NewsRow> =>
  n.id
    ? api(`content/news/${encodeURIComponent(n.id)}`, {
        method: 'PUT',
        body: JSON.stringify({ record: n, expectedUpdatedAt: n.updated_at })
      })
    : api('content/news', { method: 'POST', body: JSON.stringify({ record: n }) })

export const deleteNews = (id: string): Promise<unknown> => api(`content/news/${encodeURIComponent(id)}`, { method: 'DELETE' })
