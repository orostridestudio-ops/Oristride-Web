import '../style.css'
import '../site/site.css'
import { listGames, listNews, releaseLabel } from '../site/data'
import { $, emptyState, errorState, esc, gameArt, gameCard, initSite, newsCard } from '../site/ui'

initSite()

async function games(): Promise<Map<string, string>> {
  const grid = $('#game-grid')!
  try {
    const all = await listGames()
    grid.innerHTML = all.length
      ? all.slice(0, 6).map(gameCard).join('')
      : emptyState('Our first games are on the way.', 'New games appear here and in Orostride Launcher the moment we release them.')

    // Ô lớn bên phải hero: game nổi bật (featured) đầu tiên, nếu có.
    const spot = all.find((g) => g.featured) ?? all[0]
    const el = $<HTMLAnchorElement>('#spotlight')
    if (spot && el) {
      el.href = `/games/${spot.id}`
      el.innerHTML = `${gameArt(spot, 'banner', 'hero-img')}
        <div class="art-caption">
          <span class="pill">${spot.featured ? 'In the spotlight' : 'Latest game'}</span>
          <strong>${esc(spot.title)}</strong>
          <p>${esc(spot.tagline || releaseLabel(spot) || 'Available in Orostride Launcher')}</p>
        </div>`
    }
    return new Map(all.map((g) => [g.id, g.title]))
  } catch (e) {
    grid.innerHTML = errorState(e)
    return new Map()
  }
}

async function main(): Promise<void> {
  const [titles, news] = await Promise.all([games(), listNews({ limit: 3 }).catch((e: unknown) => e)])
  const grid = $('#news-grid')!
  if (!Array.isArray(news)) grid.innerHTML = errorState(news)
  else
    grid.innerHTML = news.length
      ? news.map((n) => newsCard(n, n.game_id ? titles.get(n.game_id) : undefined)).join('')
      : emptyState('A new chapter is taking shape.', 'Game updates and studio notes will show up here.')
}

void main()
