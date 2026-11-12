import { useMemo } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Newspaper } from 'lucide-react'
import type { GameInfo, NewsItem } from '@shared/catalog'
import { useCatalog } from '../state/catalog'
import { FadeImage } from '../components/FadeImage'
import { newsImage } from '../components/NewsList'
import { formatDate } from '../lib/format'

/** Lọc theo game nằm trên đường dẫn (/news?game=<id>, hoặc ?game=studio cho tin chung). */
const STUDIO = 'studio'

/** Trang News: bài mới nhất hiện lớn ở trên, các bài còn lại xếp lưới; lọc theo game. */
export default function News(): React.JSX.Element {
  const { news, games, loading } = useCatalog()
  const [params, setParams] = useSearchParams()
  const filter = params.get('game')
  const gameById = useMemo(() => new Map(games.map((g) => [g.id, g])), [games])

  // Chỉ hiện nút lọc cho game thực sự có tin (theo thứ tự tin mới nhất).
  const chips = useMemo(() => {
    const seen = new Map<string, string>()
    let studio = false
    for (const n of news) {
      const g = n.gameId ? gameById.get(n.gameId) : undefined
      if (g) seen.set(g.id, g.title)
      else studio = true
    }
    return { games: [...seen], studio }
  }, [news, gameById])

  const shown = news.filter((n) =>
    !filter ? true : filter === STUDIO ? !n.gameId || !gameById.has(n.gameId) : n.gameId === filter
  )
  const [first, ...rest] = shown
  const setFilter = (v: string | null): void => setParams(v ? { game: v } : {}, { replace: true })
  const showChips = chips.games.length + (chips.studio ? 1 : 0) > 1

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-8 px-10 pt-8 pb-16">
      <header>
        <div className="text-xs font-semibold tracking-[0.25em] text-brand uppercase">Orostride Studio</div>
        <h1 className="mt-1 font-display text-4xl font-black tracking-tight">News</h1>
      </header>

      {showChips && (
        <div className="-mt-2 flex flex-wrap gap-2">
          <Chip active={!filter} onClick={() => setFilter(null)}>
            All news
          </Chip>
          {chips.games.map(([id, title]) => (
            <Chip key={id} active={filter === id} onClick={() => setFilter(id)}>
              {title}
            </Chip>
          ))}
          {chips.studio && (
            <Chip active={filter === STUDIO} onClick={() => setFilter(STUDIO)}>
              Studio
            </Chip>
          )}
        </div>
      )}

      {loading ? (
        <div className="aspect-[21/9] animate-pulse rounded-3xl bg-panel" />
      ) : !first ? (
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-line py-16 text-center text-sm text-muted">
          <Newspaper size={36} />
          {filter ? 'No news for this game yet.' : 'No news yet. Check back soon!'}
        </div>
      ) : (
        <>
          <Featured item={first} game={first.gameId ? gameById.get(first.gameId) : undefined} />
          {rest.length > 0 && (
            <div className="grid grid-cols-[repeat(auto-fill,minmax(280px,1fr))] gap-6">
              {rest.map((n) => (
                <Card key={n.id} item={n} game={n.gameId ? gameById.get(n.gameId) : undefined} />
              ))}
            </div>
          )}
        </>
      )}
    </div>
  )
}

function Chip({ active, onClick, children }: { active: boolean; onClick(): void; children: React.ReactNode }): React.JSX.Element {
  return (
    <button
      onClick={onClick}
      className={`rounded-full px-4 py-1.5 text-sm font-semibold transition ${
        active ? 'bg-brand text-on-brand' : 'border border-line text-fg/70 hover:border-fg/25 hover:text-fg'
      }`}
    >
      {children}
    </button>
  )
}

/** Ảnh của tin; không có ảnh thì dùng banner của game, không có nữa thì nền màu của game. */
function Art({ item, game, className }: { item: NewsItem; game?: GameInfo; className: string }): React.JSX.Element {
  const src = newsImage(item, game)
  return (
    <div
      className={`overflow-hidden ${className}`}
      style={{ background: `linear-gradient(150deg, ${game?.accent ?? '#d64535'}66, #12151d)` }}
    >
      {src && (
        <FadeImage
          src={src}
          alt=""
          loading="lazy"
          draggable={false}
          className="size-full object-cover transition-transform duration-500 group-hover:scale-105"
        />
      )}
    </div>
  )
}

function Meta({ item, game }: { item: NewsItem; game?: GameInfo }): React.JSX.Element {
  return (
    <div className="flex items-center gap-2 text-xs text-muted">
      <span className="font-semibold tracking-wider uppercase" style={{ color: game?.accent ?? 'var(--color-brand)' }}>
        {game?.title ?? 'Studio'}
      </span>
      <span>·</span>
      <span>{formatDate(item.publishedAt)}</span>
    </div>
  )
}

/** Tin mới nhất: ảnh lớn, chữ đè lên phần dưới ảnh. */
function Featured({ item, game }: { item: NewsItem; game?: GameInfo }): React.JSX.Element {
  return (
    <Link to={`/news/${item.id}`} className="group relative block overflow-hidden rounded-3xl border border-fg/5">
      <Art item={item} game={game} className="aspect-[21/9] w-full" />
      <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/40 to-transparent" />
      <div className="absolute inset-x-0 bottom-0 flex max-w-3xl flex-col gap-2 p-8">
        <span className="w-fit rounded-full bg-brand px-2.5 py-0.5 text-[11px] font-bold tracking-wider text-on-brand uppercase">Latest</span>
        <Meta item={item} game={game} />
        <h2 className="font-display text-3xl leading-tight font-black tracking-tight text-white group-hover:underline">{item.title}</h2>
        {item.summary && <p className="line-clamp-2 text-white/75">{item.summary}</p>}
      </div>
    </Link>
  )
}

function Card({ item, game }: { item: NewsItem; game?: GameInfo }): React.JSX.Element {
  return (
    <Link
      to={`/news/${item.id}`}
      className="group flex flex-col overflow-hidden rounded-2xl border border-line bg-panel transition hover:-translate-y-0.5 hover:border-fg/20"
    >
      <Art item={item} game={game} className="aspect-video w-full" />
      <div className="flex flex-col gap-1.5 p-4">
        <Meta item={item} game={game} />
        <h3 className="line-clamp-2 font-semibold group-hover:text-brand">{item.title}</h3>
        {item.summary && <p className="line-clamp-2 text-sm text-muted">{item.summary}</p>}
      </div>
    </Link>
  )
}
