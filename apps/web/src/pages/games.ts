import '../style.css'
import '../site/site.css'
import { listGames, type Game, onDataChange } from '../site/data'
import { $, emptyState, errorState, esc, gameCard, initSite } from '../site/ui'

initSite()

/** Danh sách game, lọc theo thể loại (?tag=…). */
async function main(): Promise<void> {
  const grid = $('#game-grid')!
  const filters = $('#filters')!
  const count = $('#count')!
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
      'New games appear here the moment we announce them.'
    )
    return
  }

  const tags = [...new Set(all.flatMap((g) => g.tags))].sort((a, b) => a.localeCompare(b))

  const render = (): void => {
    const tag = new URLSearchParams(location.search).get('tag')
    const shown = tag ? all.filter((g) => g.tags.includes(tag)) : all
    filters.hidden = tags.length === 0
    filters.innerHTML = [null, ...tags]
      .map((t) => {
        const n = t ? all.filter((g) => g.tags.includes(t)).length : all.length
        return `<a class="chip ${t === tag ? 'active' : ''}" href="${t ? `?tag=${encodeURIComponent(t)}` : '/games/'}" data-tag="${esc(t ?? '')}">${esc(t ?? 'All')}<small>${n}</small></a>`
      })
      .join('')
    count.textContent = `${shown.length} game${shown.length === 1 ? '' : 's'}`
    grid.innerHTML = shown.length ? shown.map(gameCard).join('') : emptyState('No games in this genre yet.', 'Try another genre.')
  }

  filters.onclick = (e): void => {
    const a = (e.target as HTMLElement).closest<HTMLAnchorElement>('a.chip')
    if (!a) return
    e.preventDefault()
    history.replaceState(null, '', a.dataset.tag ? `?tag=${encodeURIComponent(a.dataset.tag)}` : location.pathname)
    render()
  }
  render()
}

void main()
// Bản tải mới khác bản đã lưu trên máy → vẽ lại trang với dữ liệu mới.
onDataChange(() => void main())
