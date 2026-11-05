import { FadeImage } from './FadeImage'
import { Link } from 'react-router-dom'
import type { GameInfo, NewsItem } from '@shared/catalog'
import { formatDate } from '../lib/format'

export function NewsList({
  news,
  games,
  compact = false
}: {
  news: NewsItem[]
  games: GameInfo[]
  /** Bản gọn (cột bên Trang chủ): ảnh nhỏ hơn. */
  compact?: boolean
}): React.JSX.Element {
  if (news.length === 0) return <p className="text-sm text-muted">No news yet.</p>
  const gameById = new Map(games.map((g) => [g.id, g]))

  return (
    <ul className="flex flex-col gap-3">
      {news.map((n) => {
        const game = n.gameId ? gameById.get(n.gameId) : undefined
        return (
          <li key={n.id}>
            <Link
              to={`/news/${n.id}`}
              className="group flex gap-4 rounded-xl border border-line bg-panel p-3 transition-colors hover:border-white/20"
            >
              <div
                className={`shrink-0 overflow-hidden rounded-lg ${compact ? 'aspect-square w-16' : 'aspect-video w-40'}`}
                style={{ background: `linear-gradient(150deg, ${game?.accent ?? '#d64535'}66, #12151d)` }}
              >
                {n.imageUrl && (
                  <FadeImage
                    src={n.imageUrl}
                    alt=""
                    loading="lazy"
                    draggable={false}
                    className="size-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                )}
              </div>
              <div className="min-w-0 py-0.5">
                <div className="mb-1 flex items-center gap-2 text-xs text-muted">
                  {game && (
                    <span className="font-semibold uppercase" style={{ color: game.accent }}>
                      {game.title}
                    </span>
                  )}
                  <span>{formatDate(n.publishedAt)}</span>
                </div>
                <h3 className="line-clamp-2 font-semibold group-hover:text-white">{n.title}</h3>
                {!compact && n.summary && <p className="mt-1 line-clamp-2 text-sm text-muted">{n.summary}</p>}
              </div>
            </Link>
          </li>
        )
      })}
    </ul>
  )
}
