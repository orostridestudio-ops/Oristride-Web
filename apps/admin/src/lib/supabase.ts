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
  /** Icon vuông. Không có trong mặc định của game mới: database chưa chạy migration icon vẫn lưu được game. */
  icon_url?: string | null
  tags: string[]
  featured: boolean
  sort_order: number
  published: boolean
  is_free: boolean
  /** Đơn vị nhỏ nhất của tiền tệ (USD: cent, VND: đồng). */
  price_cents: number
  currency: string
  screenshots: string[]
  release_date: string | null
  requirements: string
  updated_at?: string
}

/** Số đơn vị nhỏ nhất trong 1 đơn vị tiền tệ (giống launcher). */
export const MINOR_UNITS: Record<string, number> = { VND: 1, JPY: 1, KRW: 1 }
export const minorUnits = (currency: string): number => MINOR_UNITS[currency] ?? 100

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
  const msg = err?.message ?? 'Unknown error'
  if (err?.code === '42501' || /row-level security|permission denied/i.test(msg)) {
    return 'Your account is not allowed to do this (admin only).'
  }
  if (err?.code === '23505') return 'This id already exists.'
  if (/fetch|network/i.test(msg)) return 'Can\'t reach Supabase. Check your connection.'
  return msg
}
