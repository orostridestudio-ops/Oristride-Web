import { formatDate, releaseLabel, type Game, type News } from './data'

/** Thoát ký tự HTML cho mọi chữ lấy từ database trước khi chèn vào trang. */
export function esc(s: string | null | undefined): string {
  return (s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)
}

/** Chỉ nhận link ảnh http(s) — chặn javascript:, data: … */
export function safeUrl(u: string | null | undefined): string | null {
  return u && /^https?:\/\//i.test(u) ? u : null
}

export const $ = <T extends HTMLElement = HTMLElement>(sel: string): T | null => document.querySelector<T>(sel)

/** Tên game cho tiêu đề lớn: "Brindlemoor: The Sunstone Hunt" → Brindlemoor + dòng phụ nhỏ "The Sunstone Hunt". */
export function titleHtml(title: string): string {
  const m = /^(.{3,}?)(?::\s+|\s+[–—-]\s+)(.+)$/.exec(title.trim())
  return m ? `${esc(m[1])}<span class="title-sub">${esc(m[2])}</span>` : esc(title)
}

/** Lớp cỡ chữ theo độ dài tên (phần chính): tên dài thì nhỏ lại để không xuống quá nhiều dòng. */
export function titleSize(title: string): string {
  const main = title.split(/:\s+|\s+[–—-]\s+/)[0] ?? title
  return main.length > 18 ? 'title-xl' : main.length > 11 ? 'title-l' : ''
}

/** Màu nhấn của game (đã kiểm tra dạng #rrggbb) — dùng làm --accent trên thẻ. */
export const accentOf = (g: Game): string => (/^#[0-9a-f]{6}$/i.test(g.accent) ? g.accent : '#d64535')

/** Ảnh game, hoặc khối màu nhấn + tên game khi chưa có ảnh. */
export function gameArt(g: Game, kind: 'cover' | 'banner', extraClass = '', eager = false): string {
  const src = safeUrl(kind === 'cover' ? (g.cover_url ?? g.banner_url) : (g.banner_url ?? g.cover_url))
  if (src) return `<img class="art fade-img ${extraClass}" src="${esc(src)}" alt="${esc(g.title)}" ${eager ? 'fetchpriority="high"' : 'loading="lazy"'} />`
  return `<div class="art art-fallback ${extraClass}" style="--accent:${accentOf(g)}"><span>${esc(g.title)}</span></div>`
}

/** Nhãn nhỏ trên ảnh: Coming soon / New / Featured. */
export function badges(g: Game): string {
  const release = releaseLabel(g)
  const out: string[] = []
  if (release?.startsWith('Coming')) out.push('<span class="pill hot">Coming soon</span>')
  else if (g.release_date && Date.now() - Date.parse(g.release_date) < 60 * 864e5) out.push('<span class="pill hot">New</span>')
  if (g.featured) out.push('<span class="pill">Featured</span>')
  return out.join('')
}

export function gameCard(g: Game): string {
  return `<a class="game-card" href="${gameUrl(g.id)}" style="--accent:${accentOf(g)}">
    <div class="cover">${gameArt(g, 'cover')}<div class="badges">${badges(g)}</div></div>
    <div class="card-body">
      ${g.tags.length ? `<span class="card-tags">${g.tags.slice(0, 2).map(esc).join(' · ')}</span>` : ''}
      <h3>${esc(g.title)}</h3>
      ${g.tagline ? `<p>${esc(g.tagline)}</p>` : ''}
      <span class="card-cta">View game <i>→</i></span>
    </div>
  </a>`
}

/** Game nổi bật trên trang chủ: thẻ ngang to, ảnh banner. */
export function gameFeature(g: Game): string {
  const release = releaseLabel(g)
  return `<a class="game-feature" href="${gameUrl(g.id)}" style="--accent:${accentOf(g)}">
    ${gameArt(g, 'banner')}
    <div class="feature-body">
      <div class="tags">${badges(g)}${g.tags.slice(0, 3).map((t) => `<span class="pill">${esc(t)}</span>`).join('')}</div>
      <h3 class="${titleSize(g.title)}">${titleHtml(g.title)}</h3>
      ${g.tagline ? `<p>${esc(g.tagline)}</p>` : ''}
      ${release ? `<span class="news-meta">${esc(release)}</span>` : ''}
      <span class="card-cta">Discover ${esc(g.title.split(/:\s+|\s+[–—-]\s+/)[0])} <i>→</i></span>
    </div>
  </a>`
}

function newsImg(n: Omit<News, 'body_html'>): string {
  const img = safeUrl(n.image_url)
  return img ? `<img class="fade-img" src="${esc(img)}" alt="" loading="lazy" />` : '<div class="news-noimg" aria-hidden="true"></div>'
}

export function newsCard(n: Omit<News, 'body_html'>, gameTitle?: string): string {
  return `<a class="news-card" href="${newsUrl(n.id)}">
    <div class="news-thumb">${newsImg(n)}<span class="pill">${esc(gameTitle ?? 'Studio')}</span></div>
    <div class="news-body">
      <h3>${esc(n.title)}</h3>
      ${n.summary ? `<p class="news-summary">${esc(n.summary)}</p>` : ''}
      <time datetime="${esc(n.published_at)}">${formatDate(n.published_at)}</time>
    </div>
  </a>`
}

/** Tin to (bài mới nhất): ảnh phủ kín, chữ đè lên. */
export function newsLead(n: Omit<News, 'body_html'>, gameTitle?: string): string {
  return `<a class="news-lead" href="${newsUrl(n.id)}">
    ${newsImg(n)}
    <div class="news-body">
      <p class="eyebrow"><span class="signal"></span> Latest · ${esc(gameTitle ?? 'Studio')}</p>
      <h3>${esc(n.title)}</h3>
      ${n.summary ? `<p class="news-summary">${esc(n.summary)}</p>` : ''}
      <time datetime="${esc(n.published_at)}">${formatDate(n.published_at)}</time>
    </div>
  </a>`
}

/** Tin dạng dòng gọn (ảnh nhỏ bên trái). */
export function newsRow(n: Omit<News, 'body_html'>, gameTitle?: string): string {
  return `<a class="news-row" href="${newsUrl(n.id)}">
    <div class="news-thumb">${newsImg(n)}</div>
    <div>
      <p class="eyebrow">${esc(gameTitle ?? 'Studio')}</p>
      <h3>${esc(n.title)}</h3>
      <time datetime="${esc(n.published_at)}">${formatDate(n.published_at)}</time>
    </div>
  </a>`
}

/** Bài mới nhất to + vài bài gọn bên cạnh. */
export function newsMagazine(items: Omit<News, 'body_html'>[], title: (n: Omit<News, 'body_html'>) => string | undefined): string {
  const [lead, ...rest] = items
  if (!lead) return ''
  return `${newsLead(lead, title(lead))}${rest.length ? `<div class="news-list">${rest.map((n) => newsRow(n, title(n))).join('')}</div>` : ''}`
}

export function emptyState(title: string, text: string): string {
  return `<div class="empty"><span class="spark" aria-hidden="true">▲</span><div><h3>${esc(title)}</h3><p>${esc(text)}</p></div></div>`
}

export function errorState(e: unknown): string {
  return emptyState("We couldn't load this right now", e instanceof Error ? e.message : 'Please refresh the page in a moment.')
}

/** Trang game / bài viết: một file HTML cho tất cả, id nằm trong ?id=. */
export const gameUrl = (id: string): string => `/game/?id=${encodeURIComponent(id)}`
export const newsUrl = (id: string): string => `/article/?id=${encodeURIComponent(id)}`

/** Phần chung mọi trang của website. */
export function initSite(): void {
  document.documentElement.classList.add('js')
  for (const el of document.querySelectorAll('[data-year]')) el.textContent = String(new Date().getFullYear())
  // Ảnh có lớp fade-img hiện dần khi tải xong (sự kiện load không nổi bọt nên bắt ở pha capture).
  const reveal = (e: Event): void => {
    const t = e.target
    if (!(t instanceof HTMLImageElement)) return
    if (t.classList.contains('fade-img')) t.classList.add('loaded')
    markPixelated(t)
  }
  document.addEventListener('load', reveal, true)
  document.addEventListener('error', reveal, true)
  // Ảnh chèn vào trang mà đã có sẵn trong bộ nhớ trình duyệt (complete ngay) thì hiện luôn, không mờ dần.
  const instant = (img: HTMLImageElement): void => {
    if (img.classList.contains('fade-img') && img.complete && img.naturalWidth) img.classList.add('instant', 'loaded')
  }
  new MutationObserver((records) => {
    for (const r of records)
      for (const n of r.addedNodes) {
        if (n instanceof HTMLImageElement) instant(n)
        else if (n instanceof HTMLElement) n.querySelectorAll<HTMLImageElement>('img.fade-img').forEach(instant)
      }
  }).observe(document.body, { childList: true, subtree: true })
  for (const img of document.images) if (img.complete) markPixelated(img)
  let resizeTimer = 0
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer)
    resizeTimer = window.setTimeout(() => {
      for (const img of document.images) markPixelated(img)
    }, 150)
  })

  // Header: trong suốt trên ảnh đầu trang, có nền khi cuộn xuống.
  const header = $('#site-header')
  const onScroll = (): void => {
    header?.classList.toggle('scrolled', window.scrollY > 24)
  }
  onScroll()
  window.addEventListener('scroll', onScroll, { passive: true })

  // Menu gập trên điện thoại.
  const toggle = $('#menu-toggle')
  const setMenu = (open: boolean): void => {
    document.body.classList.toggle('menu-open', open)
    toggle?.setAttribute('aria-expanded', String(open))
    toggle?.setAttribute('aria-label', open ? 'Close menu' : 'Open menu')
  }
  toggle?.addEventListener('click', () => setMenu(!document.body.classList.contains('menu-open')))
  $('#site-nav')?.addEventListener('click', (e) => {
    if ((e.target as HTMLElement).closest('a')) setMenu(false)
  })
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') setMenu(false)
  })

  // Dải chữ chạy: nhân đôi nội dung để chạy vòng liền mạch.
  for (const t of document.querySelectorAll<HTMLElement>('[data-ticker]')) t.innerHTML += t.innerHTML

  initEmbers()
  observeReveal()
}

/**
 * Game của studio là pixel art: ảnh bị phóng to (ảnh gốc nhỏ hơn chỗ hiển thị) thì dùng image-rendering: pixelated
 * để từng ô pixel giữ nét thay vì bị làm mờ. Ảnh thu nhỏ giữ cách vẽ mượt (pixelated khi thu nhỏ sẽ răng cưa).
 */
export function markPixelated(img: HTMLImageElement): void {
  if (!img.naturalWidth || img.closest('.brand, .hero-mark, .footer-brand')) return
  const shown = img.getBoundingClientRect()
  const ratio = Math.max(shown.width / img.naturalWidth, shown.height / img.naturalHeight) * (window.devicePixelRatio || 1)
  img.classList.toggle('px', ratio > 1.15)
}

/** Đốm lửa bay lên trên dãy núi (chỗ nào có data-embers). */
export function initEmbers(): void {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
  for (const box of document.querySelectorAll<HTMLElement>('[data-embers]')) {
    if (box.childElementCount) continue
    box.innerHTML = Array.from({ length: 26 }, () => {
      const r = Math.random
      return `<i style="left:${(r() * 100).toFixed(1)}%;--s:${(r() * 3 + 1.5).toFixed(1)}px;--d:${(r() * 8 + 7).toFixed(1)}s;--delay:${(-r() * 15).toFixed(1)}s;--x:${(r() * 120 - 60).toFixed(0)}px"></i>`
    }).join('')
  }
}

/** Phần tử có data-reveal hiện dần khi cuộn tới. Gọi lại sau khi chèn nội dung mới. */
let io: IntersectionObserver | null = null
export function observeReveal(): void {
  const items = document.querySelectorAll<HTMLElement>('[data-reveal]:not(.in)')
  if (!('IntersectionObserver' in window)) {
    for (const el of items) el.classList.add('in')
    return
  }
  io ??= new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue
        e.target.classList.add('in')
        io?.unobserve(e.target)
      }
    },
    { rootMargin: '0px 0px -8% 0px', threshold: 0.08 }
  )
  for (const el of items) io.observe(el)
}
