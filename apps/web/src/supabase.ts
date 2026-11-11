import { createClient, type EmailOtpType } from '@supabase/supabase-js'

/**
 * Cùng project Supabase với launcher và CMS. Publishable key là key công khai — quyền do RLS quyết định.
 * Trang tài khoản không lưu phiên đăng nhập: chỉ xác minh link trong email rồi thôi.
 */
export const supabase = createClient(
  'https://zhqmkmntivuijgrzzdvi.supabase.co',
  'sb_publishable_735Bxp4u6x8jztMEwm4EQA__Wp4eeAP',
  { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } }
)

/** Đọc token trong link email (?token_hash=…&type=…) rồi xoá khỏi thanh địa chỉ. */
export function takeEmailToken(): { tokenHash: string; type: EmailOtpType } | null {
  const p = new URLSearchParams(location.search)
  const tokenHash = p.get('token_hash')
  const type = (p.get('type') ?? 'email') as EmailOtpType
  if (tokenHash) history.replaceState(null, '', location.pathname)
  return tokenHash ? { tokenHash, type } : null
}

/** Hiện một trong các khối data-state="…" của trang, ẩn các khối còn lại. */
export function show(state: string, message?: string): void {
  for (const el of document.querySelectorAll<HTMLElement>('[data-state]')) el.hidden = el.dataset.state !== state
  if (message !== undefined) {
    const m = document.querySelector<HTMLElement>(`[data-state="${state}"] [data-message]`)
    if (m) m.textContent = message
  }
}
