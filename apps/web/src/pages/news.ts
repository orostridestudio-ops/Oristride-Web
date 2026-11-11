import '../style.css'
import '../site/site.css'
import { listGames, listNews } from '../site/data'
import { $, emptyState, errorState, initSite, newsCard } from '../site/ui'

initSite()

async function main(): Promise<void> {
  const grid = $('#news-grid')!
  try {
    const [news, games] = await Promise.all([listNews(), listGames().catch(() => [])])
    const titles = new Map(games.map((g) => [g.id, g.title]))
    grid.innerHTML = news.length
      ? news.map((n) => newsCard(n, n.game_id ? titles.get(n.game_id) : undefined)).join('')
      : emptyState('A new chapter is taking shape.', 'Game updates and studio notes will show up here.')
  } catch (e) {
    grid.innerHTML = errorState(e)
  }
}

void main()
