/**
 * Giao diện sáng / tối. Lựa chọn lưu trong localStorage của launcher (theo máy).
 * 'system' = theo cài đặt Windows (Settings → Personalization → Colors), tự đổi khi Windows đổi.
 * Kết quả ghi vào <html data-theme="dark|light">; màu trong index.css đọc theo thuộc tính này.
 */
export type ThemePref = 'system' | 'dark' | 'light'

const KEY = 'oro.theme'
const media = window.matchMedia('(prefers-color-scheme: dark)')

export function getThemePref(): ThemePref {
  try {
    const v = localStorage.getItem(KEY)
    return v === 'dark' || v === 'light' ? v : 'system'
  } catch {
    return 'system'
  }
}

function apply(pref: ThemePref): void {
  const theme = pref === 'system' ? (media.matches ? 'dark' : 'light') : pref
  document.documentElement.dataset.theme = theme
  document.documentElement.style.colorScheme = theme
}

export function setThemePref(pref: ThemePref): void {
  try {
    localStorage.setItem(KEY, pref)
  } catch {
    // không lưu được thì vẫn đổi cho phiên này
  }
  apply(pref)
}

/** Gọi một lần khi mở launcher (trước khi vẽ giao diện để không bị nháy màu). */
export function initTheme(): void {
  apply(getThemePref())
  media.addEventListener('change', () => {
    if (getThemePref() === 'system') apply('system')
  })
}
