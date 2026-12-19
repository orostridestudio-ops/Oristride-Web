import '../style.css'
import '../site/site.css'
import { listGames, listNews, type News, onDataChange } from '../site/data'
import { $, emptyState, errorState, esc, initSite, newsCard, newsMagazine } from '../site/ui'
import { adSlot, fillAds } from '../site/ad-choices'

initSite()

/** Tin tức: lọc theo game (?game=<id>, "studio" = tin chung). Bài mới nhất to, còn lại dạng lưới. */
async function main(): Promise<void> {
  const root = $('#news-root')!
  const filters = $('#filters')!
  const count = $('#count')!
  let news: News[]
  let titles: Map<string, string>
  try {
    const [n, games] = await Promise.all([listNews(), listGames().catch(() => [])])
    news = n
    titles = new Map(games.map((g) => [g.id, g.title]))
  } catch (e) {
    root.innerHTML = errorState(e)
    return
  }
  if (!news.length) {
    root.innerHTML = emptyState('A new chapter is taking shape.', 'Game updates and studio notes will show up here.')
    return
  }

  const title = (n: Pick<News, 'game_id'>): string | undefined => (n.game_id ? titles.get(n.game_id) : undefined)
  // Chỉ hiện bộ lọc của game thật sự có tin.
  const groups = [...new Set(news.map((n) => n.game_id ?? 'studio'))]
  const label = (k: string): string => (k === 'studio' ? 'Studio' : (titles.get(k) ?? k))

  const render = (): void => {
    const key = new URLSearchParams(location.search).get('game')
    const shown = key ? news.filter((n) => (n.game_id ?? 'studio') === key) : news
    filters.hidden = groups.length < 2
    filters.innerHTML = [null, ...groups]
      .map((k) => {
        const n = k ? news.filter((x) => (x.game_id ?? 'studio') === k).length : news.length
        return `<a class="chip ${k === key ? 'active' : ''}" href="${k ? `?game=${encodeURIComponent(k)}` : '/news/'}" data-key="${esc(k ?? '')}">${esc(k ? label(k) : 'All')}<small>${n}</small></a>`
      })
      .join('')
    count.textContent = `${shown.length} post${shown.length === 1 ? '' : 's'}`
    if (!shown.length) {
      root.innerHTML = emptyState('Nothing here yet.', 'Try another filter.')
      return
    }
    const [lead, ...rest] = shown
    // Quảng cáo giữa bài mới nhất và các bài còn lại (chỉ có một bài thì sau bài đó).
    root.innerHTML = `<div class="news-mag">${newsMagazine([lead!], title)}</div>${adSlot('ad-news')}${
      rest.length ? `<div class="news-grid news-section-gap">${rest.map((n) => newsCard(n, title(n))).join('')}</div>` : ''
    }`
    fillAds()
  }

  filters.onclick = (e): void => {
    const a = (e.target as HTMLElement).closest<HTMLAnchorElement>('a.chip')
    if (!a) return
    e.preventDefault()
    history.replaceState(null, '', a.dataset.key ? `?game=${encodeURIComponent(a.dataset.key)}` : location.pathname)
    render()
  }
  render()
}

void main()
// Bản tải mới khác bản đã lưu trên máy → vẽ lại trang với dữ liệu mới.
onDataChange(() => void main())
