import '../style.css'
import '../site/site.css'
import { getGame, listNews, priceLabel, releaseLabel, type Game } from '../site/data'
import { $, emptyState, errorState, esc, gameArt, initSite, newsCard, safeUrl } from '../site/ui'

initSite()

const id = location.pathname.match(/^\/games\/([a-z0-9-]+)/)?.[1]

function render(g: Game): string {
  const banner = safeUrl(g.banner_url ?? g.cover_url)
  const release = releaseLabel(g)
  const shots = g.screenshots.map(safeUrl).filter((u): u is string => Boolean(u))
  const reqs = g.requirements
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)

  return `
  <section class="game-hero ${banner ? 'has-banner' : ''}">
    <div class="wrap game-hero-inner">
      <div class="game-cover">${gameArt(g, 'cover')}</div>
      <div class="game-head">
        <a class="text-link back" href="/games/">← All games</a>
        <h1>${esc(g.title)}</h1>
        ${g.tagline ? `<p class="intro">${esc(g.tagline)}</p>` : ''}
        <div class="tags">${g.tags.map((t) => `<a class="chip" href="/games/?tag=${encodeURIComponent(t)}">${esc(t)}</a>`).join('')}</div>
        <div class="actions">
          <a class="button primary" href="#launcher">${g.is_free ? 'Get it free' : `Get it · ${esc(priceLabel(g))}`} in Orostride Launcher</a>
        </div>
        <p class="hero-meta">${[esc(g.developer), release && esc(release)].filter(Boolean).join(' · ')}</p>
      </div>
    </div>
  </section>

  <div class="wrap game-body">
    <div>
      ${
        shots.length
          ? `<div class="shots">${shots
              .map(
                (u, i) =>
                  `<button class="shot" data-shot="${i}" aria-label="Open screenshot ${i + 1}"><img class="fade-img" src="${esc(u)}" alt="" loading="lazy" /></button>`
              )
              .join('')}</div>`
          : ''
      }
      <h2 class="sub">About this game</h2>
      <p class="prose">${esc(g.description || g.tagline || 'More details coming soon.')}</p>
      <div id="game-news"></div>
    </div>
    <aside class="facts">
      <dl>
        <dt>Price</dt><dd>${esc(priceLabel(g))}</dd>
        <dt>Developer</dt><dd>${esc(g.developer)}</dd>
        ${release ? `<dt>Release</dt><dd>${esc(release.replace(/^(Released|Coming) /, ''))}</dd>` : ''}
        <dt>Platform</dt><dd>Windows · Orostride Launcher</dd>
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
  ${shots.length ? `<dialog class="viewer" id="viewer"><button class="viewer-close" aria-label="Close">×</button><img alt="" /></dialog>` : ''}`
}

function wireViewer(shots: string[]): void {
  const dlg = $<HTMLDialogElement>('#viewer')
  if (!dlg) return
  const img = dlg.querySelector('img')!
  document.querySelector('.shots')?.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-shot]')
    if (!b) return
    img.src = shots[Number(b.dataset.shot)]!
    dlg.showModal()
  })
  dlg.addEventListener('click', (e) => {
    if (e.target === dlg || (e.target as HTMLElement).closest('.viewer-close')) dlg.close()
  })
}

async function main(): Promise<void> {
  const root = $('#game')!
  const notFound = (): void => {
    document.title = 'Game not found · Orostride Studio'
    root.innerHTML = `<div class="wrap page-top">${emptyState('Game not found', 'It may have been removed or the link is wrong.')}<p><a class="text-link" href="/games/">← All games</a></p></div>`
  }
  if (!id) return notFound()
  try {
    const g = await getGame(id)
    if (!g) return notFound()
    document.title = `${g.title} · Orostride Studio`
    document.querySelector('meta[name="description"]')?.setAttribute('content', g.tagline || `${g.title}, a game by Orostride Studio.`)
    root.innerHTML = render(g)
    const banner = safeUrl(g.banner_url ?? g.cover_url)
    // Đặt bằng JS (không ghép chuỗi vào style="…") để link ảnh lạ không phá được CSS.
    if (banner) $('.game-hero')?.style.setProperty('--banner', `url(${JSON.stringify(banner)})`)
    wireViewer(g.screenshots.map(safeUrl).filter((u): u is string => Boolean(u)))

    const news = await listNews({ gameId: g.id, limit: 3 }).catch(() => [])
    if (news.length) {
      $('#game-news')!.innerHTML =
        `<h2 class="sub">News</h2><div class="news-grid compact">${news.map((n) => newsCard(n, g.title)).join('')}</div>`
    }
  } catch (e) {
    root.innerHTML = `<div class="wrap page-top">${errorState(e)}</div>`
  }
}

void main()
