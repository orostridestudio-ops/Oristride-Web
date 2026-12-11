import { formatDate, releaseLabel, type Game, type News } from './data'
import { GAME_PLATFORMS, GAME_STATUSES, type GamePlatform } from '../../../../packages/shared/src/content'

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

const PLATFORM_ICONS: Record<GamePlatform, string> = {
  windows: '<path d="M3 5.5 10.5 4.4v7.1H3zM11.5 4.3 21 3v8.5h-9.5zM3 12.5h7.5v7.1L3 18.5zM11.5 12.5H21V21l-9.5-1.3z"/>',
  web: '<path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm6.9 6h-2.9a15.6 15.6 0 0 0-1.3-3.6A8 8 0 0 1 18.9 8ZM12 4c.8 1.2 1.5 2.5 1.9 4h-3.8c.4-1.5 1.1-2.8 1.9-4ZM4.3 14a8.2 8.2 0 0 1 0-4h3.3a16.5 16.5 0 0 0 0 4Zm.8 2h2.9c.3 1.3.8 2.5 1.3 3.6A8 8 0 0 1 5.1 16ZM8 8H5.1a8 8 0 0 1 4.2-3.6C8.8 5.5 8.3 6.7 8 8Zm4 12c-.8-1.2-1.5-2.5-1.9-4h3.8c-.4 1.5-1.1 2.8-1.9 4Zm2.3-6H9.7a14.7 14.7 0 0 1 0-4h4.6a14.7 14.7 0 0 1 0 4Zm.4 5.6c.5-1.1 1-2.3 1.3-3.6h2.9a8 8 0 0 1-4.2 3.6Zm1.7-5.6a16.5 16.5 0 0 0 0-4h3.3a8.2 8.2 0 0 1 0 4Z"/>',
  macos: '<path d="M16.4 12.6c0-2.4 2-3.6 2.1-3.7a4.6 4.6 0 0 0-3.6-2c-1.5-.2-3 .9-3.8.9-.8 0-2-.9-3.3-.9a4.9 4.9 0 0 0-4.1 2.5c-1.8 3-.5 7.5 1.2 10 .8 1.2 1.8 2.6 3.1 2.5 1.2 0 1.7-.8 3.2-.8 1.5 0 1.9.8 3.2.8 1.3 0 2.2-1.2 3-2.4a10 10 0 0 0 1.4-2.8 4.3 4.3 0 0 1-2.4-4.1ZM14 5.4a4.3 4.3 0 0 0 1-3.2 4.5 4.5 0 0 0-2.9 1.5 4.1 4.1 0 0 0-1 3.1A3.7 3.7 0 0 0 14 5.4Z"/>',
  linux: '<path d="M4 4h16a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1Zm1 2v12h14V6Zm2.3 2.3 3.2 3.2-3.2 3.2-1.4-1.4 1.8-1.8-1.8-1.8ZM12 14h5v2h-5Z"/>',
  controller: '<path d="M7.5 6h9a5.5 5.5 0 0 1 5.4 6.6l-.9 4.6a2.8 2.8 0 0 1-4.8 1.3L14 16h-4l-2.2 2.5A2.8 2.8 0 0 1 3 17.2l-.9-4.6A5.5 5.5 0 0 1 7.5 6ZM8 9v1.5H6.5v2H8V14h2v-1.5h1.5v-2H10V9Zm7.5.5a1.2 1.2 0 1 0 0 2.4 1.2 1.2 0 0 0 0-2.4Zm2 2.5a1.2 1.2 0 1 0 0 2.4 1.2 1.2 0 0 0 0-2.4Z"/>'
}

/** Biểu tượng nền tảng (Windows, Web demo…). withLabel: kèm chữ (trang game); không thì chỉ biểu tượng có tooltip (thẻ game). */
export function platformIcons(g: Game, withLabel = false): string {
  if (!g.platforms.length) return ''
  return `<span class="platforms ${withLabel ? 'with-label' : ''}">${g.platforms
    .filter((p) => p in PLATFORM_ICONS)
    .map(
      (p) =>
        `<span class="platform" title="${esc(GAME_PLATFORMS[p])}"><svg viewBox="0 0 24 24" aria-hidden="true">${PLATFORM_ICONS[p]}</svg>${
          withLabel ? `<span>${esc(GAME_PLATFORMS[p])}</span>` : `<span class="sr-only">${esc(GAME_PLATFORMS[p])}</span>`
        }</span>`
    )
    .join('')}</span>`
}

/** Nút cửa hàng: nút đầu đỏ (chính), các nút sau dạng viền. */
export function storeButtons(g: Game, size = 'large', arrow = true): string {
  return g.links
    .map((l, i) => {
      const url = safeUrl(l.url)
      if (!url) return ''
      return `<a class="button ${i === 0 ? 'primary' : 'ghost'} ${size}" href="${esc(url)}" target="_blank" rel="noopener">${esc(l.label || 'Get the game')}${
        i === 0 && arrow ? ' <span class="arrow">↗</span>' : ''
      }</a>`
    })
    .join('')
}

/** Màu nhấn của game (đã kiểm tra dạng #rrggbb) — dùng làm --accent trên thẻ. */
export const accentOf = (g: Game): string => (/^#[0-9a-f]{6}$/i.test(g.accent) ? g.accent : '#d64535')

/** Ảnh game, hoặc khối màu nhấn + tên game khi chưa có ảnh. */
export function gameArt(g: Game, kind: 'cover' | 'banner', extraClass = '', eager = false): string {
  const src = safeUrl(kind === 'cover' ? (g.cover_url ?? g.banner_url) : (g.banner_url ?? g.cover_url))
  if (src) return `<img class="art fade-img ${extraClass}" src="${esc(src)}" alt="${esc(g.title)}" ${eager ? 'fetchpriority="high"' : 'loading="lazy"'} />`
  return `<div class="art art-fallback ${extraClass}" style="--accent:${accentOf(g)}"><span>${esc(g.title)}</span></div>`
}

/** Nhãn trạng thái: chọn trong CMS (Status), không chọn thì suy ra từ ngày phát hành. */
export function statusLabel(g: Game): string | null {
  if (g.status) return GAME_STATUSES[g.status]
  const release = releaseLabel(g)
  if (release?.startsWith('Coming')) return 'Coming soon'
  if (g.release_date && Date.now() - Date.parse(g.release_date) < 60 * 864e5) return 'New'
  return null
}

/** Nhãn nhỏ trên ảnh: trạng thái + Featured. */
export function badges(g: Game): string {
  const out: string[] = []
  const status = statusLabel(g)
  if (status) out.push(`<span class="pill hot status-${esc(g.status ?? 'auto')}">${esc(status)}</span>`)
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
      <span class="card-foot"><span class="card-cta">View game <i>→</i></span>${platformIcons(g)}</span>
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
      <span class="card-foot"><span class="card-cta">Discover ${esc(g.title.split(/:\s+|\s+[–—-]\s+/)[0])} <i>→</i></span>${platformIcons(g)}</span>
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

  // Rê chuột / chạm vào link trong web thì tải trước trang đó (mọi trình duyệt; Chrome / Edge còn dựng sẵn cả trang
  // nhờ speculationrules trong partials/head.html). JS, CSS đã được giữ lâu nên chỉ còn tải file HTML nhỏ.
  {
    const done = new Set<string>()
    const warm = (e: Event): void => {
      const a = (e.target as HTMLElement).closest?.<HTMLAnchorElement>('a[href]')
      if (!a || a.origin !== location.origin || a.target || done.has(a.pathname + a.search)) return
      if (a.pathname === location.pathname && a.search === location.search) return
      done.add(a.pathname + a.search)
      const link = document.createElement('link')
      link.rel = 'prefetch'
      link.href = a.href
      document.head.append(link)
    }
    document.addEventListener('pointerover', warm, { passive: true })
    document.addEventListener('touchstart', warm, { passive: true })
  }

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
