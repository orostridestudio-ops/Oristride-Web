import '../style.css'
import '../site/site.css'
import { cachedGames, listGames, listNews, releaseLabel, type Game, onDataChange } from '../site/data'
import { $, accentOf, badges, titleHtml, titleSize, emptyState, errorState, esc, gameArt, gameCard, gameFeature, gameUrl, initEmbers, initSite, newsMagazine, observeReveal, safeUrl } from '../site/ui'

initSite()

const SLIDE_MS = 7000

// Hero thương hiệu có sẵn trong index.html — giữ lại để quay về khi danh sách game trống.
const brandMedia = $('#hero-media')?.innerHTML ?? ''
const brandStage = $('#hero-stage')?.innerHTML ?? ''
let shownKey: string | null = null
let timer = 0
let waitTimer = 0

/**
 * Hero: tối đa 4 game (nổi bật trước) chạy vòng như trailer; không có game thì hero thương hiệu.
 * Chỉ dựng lại khi nội dung đổi, để bản tải ngầm giống bản đã lưu không làm hero giật.
 */
function renderHero(all: Game[]): void {
  const hero = $('#hero')
  const media = $('#hero-media')
  const stage = $('#hero-stage')
  const rail = $('#hero-rail')
  if (!hero || !media || !stage || !rail) return
  clearTimeout(waitTimer)
  const slides = [...all.filter((g) => g.featured), ...all.filter((g) => !g.featured)].slice(0, 4)
  const key = JSON.stringify(slides.map((g) => [g.id, g.title, g.tagline, g.banner_url, g.cover_url, g.link_url, g.link_label, g.tags, g.release_date, g.featured]))
  hero.classList.remove('hero--pending')
  if (key === shownKey) return
  shownKey = key
  clearTimeout(timer)

  if (!slides.length) {
    hero.classList.add('hero--brand')
    media.innerHTML = brandMedia
    stage.innerHTML = brandStage
    rail.hidden = true
    rail.innerHTML = ''
    initEmbers()
    return
  }
  hero.classList.remove('hero--brand')
  media.innerHTML = slides.map((g, i) => `<div class="slide-bg ${i === 0 ? 'active' : ''}">${gameArt(g, 'banner', '', i === 0)}</div>`).join('')
  stage.innerHTML = slides
    .map((g, i) => {
      const release = releaseLabel(g)
      const link = safeUrl(g.link_url)
      return `<div class="slide-text ${i === 0 ? 'active' : ''}" ${i === 0 ? '' : 'aria-hidden="true"'}>
        <p class="eyebrow"><span class="signal"></span> ${g.featured ? 'Featured game' : 'From Orostride Studio'}${release ? ` · ${esc(release)}` : ''}</p>
        ${i === 0 ? `<h1 class="${titleSize(g.title)}">` : `<h2 class="hero-title ${titleSize(g.title)}">`}${titleHtml(g.title)}${i === 0 ? '</h1>' : '</h2>'}
        ${g.tagline ? `<p class="intro">${esc(g.tagline)}</p>` : ''}
        <div class="hero-meta">${badges(g)}${g.tags.slice(0, 3).map((t) => `<span class="pill">${esc(t)}</span>`).join('')}</div>
        <div class="actions">
          <a class="button primary large" href="${gameUrl(g.id)}">Discover the game <span class="arrow">→</span></a>
          ${link ? `<a class="button large ghost" href="${esc(link)}" target="_blank" rel="noopener">${esc(g.link_label || 'Get the game')}</a>` : '<a class="button large ghost" href="/games/">All games</a>'}
        </div>
      </div>`
    })
    .join('')

  rail.hidden = slides.length < 2
  rail.style.setProperty('--slide-ms', `${SLIDE_MS}ms`)
  rail.innerHTML =
    slides.length < 2
      ? ''
      : slides
          .map(
            (g, i) => `<button class="rail-item ${i === 0 ? 'active' : ''}" data-i="${i}" style="--accent:${accentOf(g)}" aria-label="Show ${esc(g.title)}">
        <span class="rail-thumb">${gameArt(g, 'banner')}</span>
        <span class="rail-label"><strong>${esc(g.title)}</strong><span class="rail-bar"><i></i></span></span>
      </button>`
          )
          .join('')
  slideCount = slides.length
  current = 0
  schedule()
}

// Điều khiển slider: gắn một lần (dựng lại hero không nhân đôi sự kiện).
let slideCount = 0
let current = 0
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
function show(i: number): void {
  const hero = $('#hero')
  if (!hero || slideCount < 2) return
  current = (i + slideCount) % slideCount
  const lists = ['#hero-media .slide-bg', '#hero-stage .slide-text', '#hero-rail .rail-item'].map((sel) => [...document.querySelectorAll<HTMLElement>(sel)])
  for (const list of lists) list.forEach((el, j) => el.classList.toggle('active', j === current))
  lists[1]!.forEach((el, j) => (j === current ? el.removeAttribute('aria-hidden') : el.setAttribute('aria-hidden', 'true')))
  // Khởi động lại thanh tiến trình của mục đang chọn.
  const bar = lists[2]![current]?.querySelector<HTMLElement>('.rail-bar i')
  if (bar) {
    bar.style.animation = 'none'
    void bar.offsetWidth
    bar.style.animation = ''
  }
  schedule()
}
function schedule(): void {
  clearTimeout(timer)
  if (!calm && slideCount > 1 && !$('#hero')?.classList.contains('paused') && !document.hidden) timer = window.setTimeout(() => show(current + 1), SLIDE_MS)
}
$('#hero-rail')?.addEventListener('click', (e) => {
  const b = (e.target as HTMLElement).closest<HTMLElement>('[data-i]')
  if (b) show(Number(b.dataset.i))
})
// Rê chuột vào nội dung thì dừng tự chuyển, để kịp đọc.
$('#hero-stage')?.addEventListener('mouseenter', () => {
  $('#hero')?.classList.add('paused')
  clearTimeout(timer)
})
$('#hero-stage')?.addEventListener('mouseleave', () => {
  $('#hero')?.classList.remove('paused')
  schedule()
})
document.addEventListener('visibilitychange', () => (document.hidden ? clearTimeout(timer) : schedule()))

// Có danh sách game lần trước thì dựng ngay; lần đầu thì giữ nền tối chờ dữ liệu (tối đa 2,5 giây).
const cached = cachedGames()
if (cached) renderHero(cached)
else waitTimer = window.setTimeout(() => $('#hero')?.classList.remove('hero--pending'), 2500)

async function games(): Promise<Map<string, string>> {
  const grid = $('#game-grid')!
  try {
    const all = await listGames()
    renderHero(all)
    if (!all.length) {
      grid.innerHTML = emptyState('Our first games are on the way.', 'New games appear here the moment we announce them.')
    } else {
      const [first, ...rest] = [...all.filter((g) => g.featured), ...all.filter((g) => !g.featured)]
      grid.innerHTML = gameFeature(first!) + rest.slice(0, 6).map(gameCard).join('')
    }
    return new Map(all.map((g) => [g.id, g.title]))
  } catch (e) {
    grid.innerHTML = errorState(e)
    return new Map()
  }
}

async function main(): Promise<void> {
  const [titles, news] = await Promise.all([games(), listNews({ limit: 4 }).catch((e: unknown) => e)])
  const grid = $('#news-grid')!
  if (!Array.isArray(news)) grid.innerHTML = errorState(news)
  else
    grid.innerHTML = news.length
      ? newsMagazine(news, (n) => (n.game_id ? titles.get(n.game_id) : undefined))
      : emptyState('A new chapter is taking shape.', 'Game updates and studio notes will show up here.')
  observeReveal()
}

void main()
// Bản tải mới khác bản đã lưu trên máy → vẽ lại trang với dữ liệu mới.
onDataChange(() => void main())
