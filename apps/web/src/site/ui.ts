import { formatBytes, formatDate, launcherInfo, priceLabel, releaseLabel, type Game, type News } from './data'

/** Thoát ký tự HTML cho mọi chữ lấy từ database trước khi chèn vào trang. */
export function esc(s: string | null | undefined): string {
  return (s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)
}

/** Chỉ nhận link ảnh http(s) — chặn javascript:, data: … */
export function safeUrl(u: string | null | undefined): string | null {
  return u && /^https?:\/\//i.test(u) ? u : null
}

export const $ = <T extends HTMLElement = HTMLElement>(sel: string): T | null => document.querySelector<T>(sel)

/** Ảnh game, hoặc khối màu nhấn + tên game khi chưa có ảnh (giống launcher). */
export function gameArt(g: Game, kind: 'cover' | 'banner', extraClass = ''): string {
  const src = safeUrl(kind === 'cover' ? (g.cover_url ?? g.banner_url) : (g.banner_url ?? g.cover_url))
  if (src) return `<img class="art fade-img ${extraClass}" src="${esc(src)}" alt="${esc(g.title)}" loading="lazy" />`
  const accent = /^#[0-9a-f]{6}$/i.test(g.accent) ? g.accent : '#a8322a'
  return `<div class="art art-fallback ${extraClass}" style="--accent:${accent}"><span>${esc(g.title)}</span></div>`
}

export function gameCard(g: Game): string {
  const release = releaseLabel(g)
  const soon = release?.startsWith('Coming')
  return `<a class="game-card" href="/games/${esc(g.id)}">
    <div class="cover">${gameArt(g, 'cover')}${soon ? '<span class="pill">Coming soon</span>' : g.featured ? '<span class="pill">Featured</span>' : ''}</div>
    <div class="card-body">
      <h3>${esc(g.title)}</h3>
      <p>${esc(g.tagline)}</p>
      <div class="card-meta"><span>${esc(priceLabel(g))}</span>${g.tags
        .slice(0, 2)
        .map((t) => `<span>${esc(t)}</span>`)
        .join('')}</div>
    </div>
  </a>`
}

export function newsCard(n: Omit<News, 'body_html'>, gameTitle?: string): string {
  const img = safeUrl(n.image_url)
  return `<a class="news-card" href="/news/${esc(n.id)}">
    ${img ? `<img class="fade-img" src="${esc(img)}" alt="" loading="lazy" />` : '<div class="news-noimg" aria-hidden="true"></div>'}
    <div class="news-body">
      <p class="eyebrow">${esc(gameTitle ?? 'Studio')}</p>
      <h3>${esc(n.title)}</h3>
      ${n.summary ? `<p class="news-summary">${esc(n.summary)}</p>` : ''}
      <time datetime="${esc(n.published_at)}">${formatDate(n.published_at)}</time>
    </div>
  </a>`
}

export function emptyState(title: string, text: string): string {
  return `<div class="empty"><span class="spark" aria-hidden="true">▲</span><div><h3>${esc(title)}</h3><p>${esc(text)}</p></div></div>`
}

export function errorState(e: unknown): string {
  return emptyState("We couldn't load this right now", e instanceof Error ? e.message : 'Please refresh the page in a moment.')
}

/** Ghi phiên bản + dung lượng vào mọi chỗ có data-launcher-version / data-launcher-meta. */
export async function hydrateDownload(): Promise<void> {
  const info = await launcherInfo()
  if (!info) return
  for (const el of document.querySelectorAll<HTMLElement>('[data-launcher-meta]')) {
    el.textContent = `Free · Version ${info.version}${info.size ? ` · ${formatBytes(info.size)}` : ''} · Windows 10 and 11`
  }
}

/** Phần chung mọi trang của website. */
export function initSite(): void {
  for (const el of document.querySelectorAll('[data-year]')) el.textContent = String(new Date().getFullYear())
  void hydrateDownload()
  // Ảnh có lớp fade-img hiện dần khi tải xong (sự kiện load không nổi bọt nên bắt ở pha capture).
  const reveal = (e: Event): void => {
    const t = e.target
    if (t instanceof HTMLImageElement && t.classList.contains('fade-img')) t.classList.add('loaded')
  }
  document.addEventListener('load', reveal, true)
  document.addEventListener('error', reveal, true)

  // Nút sáng / tối trong header: đổi mượt và nhớ lựa chọn (partials/theme.html đọc lại khi mở trang).
  for (const btn of document.querySelectorAll<HTMLButtonElement>('[data-theme-toggle]')) {
    btn.addEventListener('click', () => switchTheme(document.documentElement.dataset.theme === 'light' ? 'dark' : 'light'))
  }
}

function switchTheme(next: 'light' | 'dark'): void {
  try {
    localStorage.setItem('oro.theme', next)
  } catch {
    // chế độ riêng tư: chỉ đổi cho trang này
  }
  const apply = (): void => {
    document.documentElement.dataset.theme = next
  }
  // Trình duyệt chụp trang trước/sau rồi mờ dần từ cái này sang cái kia (không phải chuyển màu từng phần tử,
  // nên không bao giờ kẹt nửa sáng nửa tối). Trình duyệt cũ / người dùng tắt hiệu ứng: đổi ngay.
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
  if (reduce || !document.startViewTransition) apply()
  else document.startViewTransition(apply)
}
