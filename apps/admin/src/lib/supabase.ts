import { createClient } from '@supabase/supabase-js'

/** Cùng project Supabase với launcher. Publishable key là key công khai — quyền do RLS quyết định. */
const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL ?? 'https://zhqmkmntivuijgrzzdvi.supabase.co'
const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_KEY ?? 'sb_publishable_735Bxp4u6x8jztMEwm4EQA__Wp4eeAP'

export const supabase = createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: { flowType: 'pkce', persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
})

export interface GameRow {
  id: string
  title: string
  tagline: string
  description: string
  developer: string
  accent: string
  cover_url: string | null
  banner_url: string | null
  tags: string[]
  featured: boolean
  sort_order: number
  published: boolean
  updated_at?: string
}

export interface NewsRow {
  id: string
  game_id: string | null
  title: string
  summary: string
  body_html: string
  image_url: string | null
  url: string | null
  published: boolean
  published_at: string
  updated_at?: string
}

/** Lỗi Supabase → câu dễ hiểu. */
export function errorText(err: { message?: string; code?: string } | null | undefined): string {
  const msg = err?.message ?? 'Lỗi không rõ'
  if (err?.code === '42501' || /row-level security|permission denied/i.test(msg)) {
    return 'Tài khoản không có quyền admin cho thao tác này.'
  }
  if (err?.code === '23505') return 'Mã (id) này đã tồn tại.'
  if (/fetch|network/i.test(msg)) return 'Không kết nối được Supabase. Kiểm tra mạng.'
  return msg
}
