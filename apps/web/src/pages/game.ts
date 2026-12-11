import '../style.css'
import '../site/site.css'
import { getGame, listGames, listNews, releaseLabel, type Game, onDataChange } from '../site/data'
import { $, accentOf, badges, titleHtml, titleSize, emptyState, errorState, esc, gameArt, gameCard, initSite, markPixelated, newsCard, observeReveal, safeUrl } from '../site/ui'

initSite()

const id = new URLSearchParams(location.search).get('id')

function render(g: Game): string {
  const release = releaseLabel(g)
  const link = safeUrl(g.link_url)
  const linkLabel = esc(g.link_label || 'Get the game')
  const shots = g.screenshots.map(safeUrl).filter((u): u is string => Boolean(u))
  const reqs = g.requirements
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)

  return `
  <section class="game-hero" style="--accent:${accentOf(g)}">
    <div class="game-hero-bg">${gameArt(g, 'banner', '', true)}</div>
    <div class="wrap game-hero-inner">
      <div class="game-head">
        <a class="back" href="/games/">← All games</a>
        <div class="tags">${badges(g)}${g.tags.map((t) => `<a class="pill" href="/games/?tag=${encodeURIComponent(t)}">${esc(t)}</a>`).join('')}</div>
        <h1 class="${titleSize(g.title)}">${titleHtml(g.title)}</h1>
        ${g.tagline ? `<p class="intro">${esc(g.tagline)}</p>` : ''}
        <div class="actions">
          ${link ? `<a class="button primary large" href="${esc(link)}" target="_blank" rel="noopener">${linkLabel} <span class="arrow">→</span></a>` : ''}
          ${shots.length ? `<a class="button large ghost" href="#media">Screenshots</a>` : ''}
          <a class="button large ghost" href="#about">About the game</a>
        </div>
      </div>
      <div class="game-cover">${gameArt(g, 'cover')}</div>
    </div>
  </section>

  <div class="wrap game-body">
    <div>
      ${
        shots.length
          ? `<h2 class="sub" id="media">Media</h2>
            <button class="gallery-main" id="gallery-main" aria-label="Open screenshot full size">
              <img class="fade-img" src="${esc(shots[0]!)}" alt="${esc(g.title)} screenshot 1" />
              <span class="pill">1 / ${shots.length}</span>
            </button>
            ${
              shots.length > 1
                ? `<div class="gallery-thumbs">${shots
                    .map(
                      (u, i) =>
                        `<button class="thumb ${i === 0 ? 'active' : ''}" data-shot="${i}" aria-label="Show screenshot ${i + 1}"><img src="${esc(u)}" alt="" loading="lazy" /></button>`
                    )
                    .join('')}</div>`
                : ''
            }`
          : ''
      }
      <h2 class="sub" id="about">About this game</h2>
      <p class="prose">${esc(g.description || g.tagline || 'More details coming soon.')}</p>
      <div id="game-news"></div>
    </div>
    <aside class="facts">
      ${link ? `<a class="button primary" href="${esc(link)}" target="_blank" rel="noopener">${linkLabel}</a>` : ''}
      <dl>
        <dt>Developer</dt><dd>${esc(g.developer)}</dd>
        ${release ? `<dt>${release.startsWith('Coming') ? 'Release' : 'Released'}</dt><dd>${esc(release.replace(/^(Released|Coming) /, ''))}</dd>` : '<dt>Release</dt><dd>To be announced</dd>'}
        ${g.tags.length ? `<dt>Genre</dt><dd>${g.tags.map(esc).join(', ')}</dd>` : ''}
      </dl>
      ${
        reqs.length
          ? `<h3>System requirements</h3><ul class="reqs">${reqs
              .map((l) => {
                const [k, ...v] = l.split(':')
                return v.length ? `<li><span>${esc(k)}</span>${esc(v.join(':').trim())}</li>` : `<li>${esc(l)}</li>`
              })
              .join('')}</ul>`
          : ''
      }
    </aside>
  </div>
  <section class="section wrap more-games" id="more-games" hidden></section>
  ${
    shots.length
      ? `<dialog class="viewer" id="viewer" aria-label="Screenshot">
          <button class="viewer-btn viewer-close" aria-label="Close">×</button>
          ${shots.length > 1 ? '<button class="viewer-btn viewer-prev" aria-label="Previous">‹</button><button class="viewer-btn viewer-next" aria-label="Next">›</button>' : ''}
          <img alt="" />
        </dialog>`
      : ''
  }`
}

/** Ảnh lớn + dải ảnh nhỏ; bấm ảnh lớn mở xem toàn màn hình (← → để chuyển, Esc để đóng). */
function wireGallery(shots: string[], title: string): void {
  const main = $<HTMLButtonElement>('#gallery-main')
  const dlg = $<HTMLDialogElement>('#viewer')
  if (!main || !dlg || !shots.length) return
  const mainImg = main.querySelector('img')!
  const counter = main.querySelector('.pill')!
  const big = dlg.querySelector('img')!
  const thumbs = [...document.querySelectorAll<HTMLElement>('.thumb')]
  let i = 0
  const show = (n: number): void => {
    i = (n + shots.length) % shots.length
    mainImg.src = shots[i]!
    mainImg.onload = (): void => markPixelated(mainImg)
    mainImg.alt = `${title} screenshot ${i + 1}`
    big.src = shots[i]!
    counter.textContent = `${i + 1} / ${shots.length}`
    thumbs.forEach((t, j) => t.classList.toggle('active', j === i))
  }
  document.querySelector('.gallery-thumbs')?.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-shot]')
    if (b) show(Number(b.dataset.shot))
  })
  big.addEventListener('load', () => markPixelated(big))
  main.addEventListener('click', () => {
    big.src = shots[i]!
    dlg.showModal()
    markPixelated(big)
  })
  dlg.addEventListener('click', (e) => {
    const t = e.target as HTMLElement
    if (t.closest('.viewer-prev')) show(i - 1)
    else if (t.closest('.viewer-next')) show(i + 1)
    else if (t === dlg || t.closest('.viewer-close')) dlg.close()
  })
  dlg.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft') show(i - 1)
    if (e.key === 'ArrowRight') show(i + 1)
  })
}

async function main(): Promise<void> {
  const root = $('#game')!
  const notFound = (): void => {
    document.title = 'Game not found · Orostride Studio'
    root.innerHTML = `<div class="wrap legal">${emptyState('Game not found', 'It may have been removed or the link is wrong.')}<p style="margin-top:24px"><a class="text-link" href="/games/">← All games</a></p></div>`
  }
  if (!id) return notFound()
  try {
    const g = await getGame(id)
    if (!g) return notFound()
    document.title = `${g.title} · Orostride Studio`
    document.querySelector('meta[name="description"]')?.setAttribute('content', g.tagline || `${g.title}, a game by Orostride Studio.`)
    root.innerHTML = render(g)
    wireGallery(g.screenshots.map(safeUrl).filter((u): u is string => Boolean(u)), g.title)

    const [news, all] = await Promise.all([listNews({ gameId: g.id, limit: 3 }).catch(() => []), listGames().catch(() => [])])
    if (news.length) {
      $('#game-news')!.innerHTML =
        `<h2 class="sub">Latest news</h2><div class="news-grid compact">${news.map((n) => newsCard(n, g.title)).join('')}</div>`
    }
    // Gợi ý game khác: cùng thể loại trước.
    const others = all
      .filter((x) => x.id !== g.id)
      .sort((a, b) => b.tags.filter((t) => g.tags.includes(t)).length - a.tags.filter((t) => g.tags.includes(t)).length)
      .slice(0, 3)
    const more = $('#more-games')
    if (others.length && more) {
      more.hidden = false
      more.innerHTML = `<div class="section-head" data-reveal><div><p class="eyebrow">Keep climbing</p><h2>More from <em>Orostride.</em></h2></div><a class="text-link" href="/games/">All games →</a></div>
        <div class="game-grid">${others.map(gameCard).join('')}</div>`
      observeReveal()
    }
  } catch (e) {
    root.innerHTML = `<div class="wrap legal">${errorState(e)}</div>`
  }
}

void main()
// Bản tải mới khác bản đã lưu trên máy → vẽ lại trang với dữ liệu mới.
onDataChange(() => void main())
