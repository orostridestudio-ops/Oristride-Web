import type { GameInfo, NewsItem } from '@shared/catalog'
import { formatDate } from '../lib/format'

export function NewsList({
  news,
  games
}: {
  news: NewsItem[]
  games: GameInfo[]
}): React.JSX.Element {
  if (news.length === 0) return <p className="text-sm text-muted">Chưa có tin tức.</p>
  const gameById = new Map(games.map((g) => [g.id, g]))

  return (
    <ul className="flex flex-col gap-3">
      {news.map((n) => {
        const game = n.gameId ? gameById.get(n.gameId) : undefined
        return (
          <li
            key={n.id}
            className="rounded-xl border border-line bg-panel p-4 transition-colors hover:border-white/20"
          >
            <div className="mb-1 flex items-center gap-2 text-xs text-muted">
              {game && (
                <span className="font-semibold uppercase" style={{ color: game.accent }}>
                  {game.title}
                </span>
              )}
              <span>{formatDate(n.publishedAt)}</span>
            </div>
            <h3 className="font-semibold">{n.title}</h3>
            <p className="mt-1 text-sm text-muted">{n.summary}</p>
          </li>
        )
      })}
    </ul>
  )
}
