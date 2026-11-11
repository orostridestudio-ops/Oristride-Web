import '../style.css'
import '../site/site.css'
import { listGames, type Game } from '../site/data'
import { $, emptyState, errorState, esc, gameCard, initSite } from '../site/ui'

initSite()

/** Danh sách game, lọc theo thể loại (?tag=… — giống bộ lọc Genres trong Store của launcher). */
async function main(): Promise<void> {
  const grid = $('#game-grid')!
  const filters = $('#filters')!
  let all: Game[]
  try {
    all = await listGames()
  } catch (e) {
    grid.innerHTML = errorState(e)
    return
  }
  if (all.length === 0) {
    grid.innerHTML = emptyState(
      'Our first games are on the way.',
      'New games appear here and in Orostride Launcher the moment we release them.'
    )
    return
  }

  const tags = [...new Set(all.flatMap((g) => g.tags))].sort((a, b) => a.localeCompare(b))

  const render = (): void => {
    const tag = new URLSearchParams(location.search).get('tag')
    const shown = tag ? all.filter((g) => g.tags.includes(tag)) : all
    filters.hidden = tags.length === 0
    filters.innerHTML = [null, ...tags]
      .map(
        (t) =>
          `<a class="chip ${t === tag ? 'active' : ''}" href="${t ? `?tag=${encodeURIComponent(t)}` : '/games/'}" data-tag="${esc(t ?? '')}">${esc(t ?? 'All')}</a>`
      )
      .join('')
    grid.innerHTML = shown.length ? shown.map(gameCard).join('') : emptyState('No games in this genre yet.', 'Try another genre.')
  }

  filters.addEventListener('click', (e) => {
    const a = (e.target as HTMLElement).closest<HTMLAnchorElement>('a.chip')
    if (!a) return
    e.preventDefault()
    history.replaceState(null, '', a.dataset.tag ? `?tag=${encodeURIComponent(a.dataset.tag)}` : location.pathname)
    render()
  })
  render()
}

void main()
