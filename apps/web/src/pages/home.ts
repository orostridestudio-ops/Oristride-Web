import '../style.css'
import '../site/site.css'
import { listGames, listNews, type Game, onDataChange } from '../site/data'
import { $, emptyState, errorState, esc, gameTile, initSite, newsCard, observeReveal } from '../site/ui'

initSite()

/** Bộ lọc trên lưới: "play" = chỉ game chơi được trên web, còn lại là thể loại (tag). Lưu trong ?play / ?tag. */
type Filter = { kind: 'all' } | { kind: 'play' } | { kind: 'tag'; tag: string }

function readFilter(): Filter {
  const q = new URLSearchParams(location.search)
  if (q.has('play')) return { kind: 'play' }
  const tag = q.get('tag')
  return tag ? { kind: 'tag', tag } : { kind: 'all' }
}

const filterHref = (f: Filter): string => (f.kind === 'play' ? '?play' : f.kind === 'tag' ? `?tag=${encodeURIComponent(f.tag)}` : '/')
const sameFilter = (a: Filter, b: Filter): boolean => filterHref(a) === filterHref(b)

/** Game chơi được trên web lên trước, trong mỗi nhóm game nổi bật lên trước (thứ tự CMS giữ nguyên còn lại). */
function ordered(all: Game[]): Game[] {
  const rank = (g: Game): number => (g.embed ? 0 : 2) + (g.featured ? 0 : 1)
  return all.map((g, i) => ({ g, i })).sort((a, b) => rank(a.g) - rank(b.g) || a.i - b.i).map((x) => x.g)
}

let all: Game[] = []

function renderGrid(): void {
  const grid = $('#game-grid')!
  const filters = $('#filters')!
  const count = $('#count')!
  if (!all.length) {
    filters.hidden = true
    count.textContent = ''
    grid.innerHTML = emptyState('Our first games are on the way.', 'New games appear here the moment we release them.')
    return
  }
  const current = readFilter()
  const playable = all.filter((g) => g.embed).length
  const tags = [...new Set(all.flatMap((g) => g.tags))].sort((a, b) => a.localeCompare(b))
  const chips: { f: Filter; label: string; n: number }[] = [
    { f: { kind: 'all' }, label: 'All games', n: all.length },
    ...(playable && playable < all.length ? [{ f: { kind: 'play' } as Filter, label: '▶ Play in browser', n: playable }] : []),
    ...tags.map((tag) => ({ f: { kind: 'tag', tag } as Filter, label: tag, n: all.filter((g) => g.tags.includes(tag)).length }))
  ]
  filters.hidden = chips.length < 2
  filters.innerHTML = chips
    .map((c) => `<a class="chip ${sameFilter(c.f, current) ? 'active' : ''}" href="${esc(filterHref(c.f))}">${esc(c.label)}<small>${c.n}</small></a>`)
    .join('')

  const shown = ordered(all).filter((g) => (current.kind === 'play' ? g.embed : current.kind === 'tag' ? g.tags.includes(current.tag) : true))
  count.textContent = `${shown.length} game${shown.length === 1 ? '' : 's'}`
  // Ô to đầu lưới chỉ khi xem tất cả và có từ 3 game (ít hơn thì ô to làm lưới trông trống).
  const big = current.kind === 'all' && shown.length >= 3
  grid.innerHTML = shown.length
    ? shown.map((g, i) => gameTile(g, big && i === 0)).join('')
    : emptyState('No games here yet.', 'Try another filter.')
}

// Bấm chip: đổi địa chỉ (không tải lại trang) rồi vẽ lại lưới.
$('#filters')?.addEventListener('click', (e) => {
  const a = (e.target as HTMLElement).closest<HTMLAnchorElement>('a.chip')
  if (!a) return
  e.preventDefault()
  history.replaceState(null, '', a.getAttribute('href') === '/' ? location.pathname : a.getAttribute('href'))
  renderGrid()
})

async function main(): Promise<void> {
  const [games, news] = await Promise.all([listGames().catch((e: unknown) => e), listNews({ limit: 3 }).catch(() => [])])
  if (!Array.isArray(games)) {
    $('#game-grid')!.innerHTML = errorState(games)
    return
  }
  all = games
  renderGrid()
  const titles = new Map(all.map((g) => [g.id, g.title]))
  const section = $('#news')!
  section.hidden = !news.length
  $('#news-grid')!.innerHTML = news.map((n) => newsCard(n, n.game_id ? titles.get(n.game_id) : undefined)).join('')
  observeReveal()
}

void main()
// Bản tải mới khác bản đã lưu trên máy → vẽ lại trang với dữ liệu mới.
onDataChange(() => void main())
