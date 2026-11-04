import { FadeImage } from '../components/FadeImage'
import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ChevronLeft, ChevronRight, Search } from 'lucide-react'
import type { GameInfo } from '@shared/catalog'
import { useCatalog } from '../state/catalog'
import { GameArt } from '../components/GameArt'
import { NewsList } from '../components/NewsList'
import { PriceTag, TagChips, isComingSoon, mediaOf, releaseLabel } from '../components/StoreBits'

const ROTATE_MS = 8000

type Tab = 'all' | 'free' | 'soon'

const fold = (s: string): string =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/gi, 'd')
    .toLowerCase()

export default function Store(): React.JSX.Element {
  const { games, news, loading } = useCatalog()
  const [tab, setTab] = useState<Tab>('all')
  const [query, setQuery] = useState('')
  const [hovered, setHovered] = useState<GameInfo | null>(null)

  const list = useMemo(() => {
    const q = fold(query.trim())
    return games
      .filter((g) => (tab === 'free' ? g.isFree : tab === 'soon' ? isComingSoon(g) : true))
      .filter((g) => !q || fold(g.title).includes(q) || g.tags.some((t) => fold(t).includes(q)))
  }, [games, tab, query])

  if (loading) {
    return (
      <div className="mx-auto flex max-w-6xl flex-col gap-6 px-8 py-6">
        <div className="h-[400px] animate-pulse rounded-xl bg-panel" />
        <div className="h-64 animate-pulse rounded-xl bg-panel" />
      </div>
    )
  }

  const featured = games.filter((g) => g.featured)
  const heroes = featured.length > 0 ? featured : games.slice(0, 4)
  const preview = hovered ?? list[0]

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-10 px-8 py-6">
      {/* Thanh phụ của Store: tìm kiếm */}
      <div className="flex items-center justify-between gap-4">
        <h1 className="font-display text-2xl font-bold">Featured &amp; Recommended</h1>
        <div className="relative w-72">
          <Search size={16} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search the store"
            className="w-full rounded-lg border border-line bg-panel py-2 pr-3 pl-9 text-sm outline-none focus:border-brand"
          />
        </div>
      </div>

      {!query && heroes.length > 0 && <FeaturedCarousel games={heroes} />}

      {/* Danh sách kiểu Steam: tab + hàng game, bên phải xem nhanh game đang di chuột */}
      <section>
        <div className="mb-3 flex gap-1 border-b border-line">
          {(
            [
              ['all', query ? `Results (${list.length})` : 'All Games'],
              ['free', 'Free to Play'],
              ['soon', 'Coming Soon']
            ] as const
          ).map(([k, label]) => (
            <button
              key={k}
              onClick={() => setTab(k)}
              className={`-mb-px border-b-2 px-4 py-2.5 text-sm font-semibold transition ${
                tab === k ? 'border-brand text-white' : 'border-transparent text-muted hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {list.length === 0 ? (
          <div className="rounded-xl border border-dashed border-line py-16 text-center text-sm text-muted">
            {query ? `No games match "${query}".` : 'Nothing here yet.'}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1fr_300px]">
            <ul className="flex flex-col gap-1.5" onMouseLeave={() => setHovered(null)}>
              {list.map((g) => (
                <GameRow key={g.id} game={g} active={preview?.id === g.id} onHover={() => setHovered(g)} />
              ))}
            </ul>
            {preview && <HoverPreview game={preview} />}
          </div>
        )}
      </section>

      {news.length > 0 && (
        <section>
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-display text-xl font-bold">News</h2>
            <Link to="/news" className="text-sm text-muted hover:text-white">
              See all
            </Link>
          </div>
          <NewsList news={news.slice(0, 3)} games={games} />
        </section>
      )}
    </div>
  )
}

/** Banner lớn bên trái + bảng thông tin & ảnh chụp bên phải; tự chuyển, dừng khi di chuột. */
function FeaturedCarousel({ games }: { games: GameInfo[] }): React.JSX.Element {
  const navigate = useNavigate()
  const [index, setIndex] = useState(0)
  const [paused, setPaused] = useState(false)
  const [shot, setShot] = useState<string | null>(null)
  const count = games.length
  const g = games[index % count]!
  const shots = mediaOf(g).slice(1, 5)

  useEffect(() => {
    setShot(null)
    if (paused || count < 2) return
    const t = window.setTimeout(() => setIndex((i) => (i + 1) % count), ROTATE_MS)
    return () => window.clearTimeout(t)
  }, [index, paused, count])

  const go = (d: number): void => setIndex((i) => (i + d + count) % count)

  return (
    <section onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}>
      <div className="relative">
        <div
          key={g.id}
          onClick={() => navigate(`/games/${g.id}`)}
          className="grid h-[380px] cursor-pointer grid-cols-[1fr_340px] overflow-hidden rounded-xl border border-line bg-panel shadow-2xl shadow-black/40 transition hover:border-white/20"
        >
          <div className="relative overflow-hidden">
            {shot ? (
              <FadeImage src={shot} alt="" className="absolute inset-0 size-full object-cover" draggable={false} />
            ) : (
              <GameArt game={g} variant="banner" className="absolute inset-0 size-full" />
            )}
          </div>
          <div className="flex min-w-0 flex-col gap-3 bg-gradient-to-b from-panel-2 to-panel p-5">
            <div className="font-display text-2xl leading-tight font-black">{g.title}</div>
            {shots.length > 0 ? (
              <div className="grid grid-cols-2 gap-2">
                {shots.map((s) => (
                  <div
                    key={s}
                    onMouseEnter={() => setShot(s)}
                    onMouseLeave={() => setShot(null)}
                    className="aspect-video overflow-hidden rounded-md bg-white/5 opacity-80 transition hover:opacity-100"
                  >
                    <FadeImage src={s} alt="" className="size-full object-cover" />
                  </div>
                ))}
              </div>
            ) : (
              <p className="line-clamp-4 text-sm leading-relaxed text-white/70">{g.description || g.tagline}</p>
            )}
            <div className="mt-auto flex flex-col gap-3">
              <div className="text-sm text-white/80">{isComingSoon(g) ? releaseLabel(g) : g.tagline}</div>
              <TagChips tags={g.tags} />
              <div className="flex items-center justify-between">
                <span className="text-xs text-muted">{g.owned ? 'Already in your library' : 'Now available'}</span>
                <PriceTag game={g} size="lg" />
              </div>
            </div>
          </div>
        </div>

        {count > 1 && (
          <>
            <button
              aria-label="Previous"
              onClick={() => go(-1)}
              className="absolute top-1/2 -left-5 grid h-24 w-10 -translate-y-1/2 place-items-center rounded-lg bg-panel/80 text-muted backdrop-blur hover:text-white"
            >
              <ChevronLeft size={22} />
            </button>
            <button
              aria-label="Next"
              onClick={() => go(1)}
              className="absolute top-1/2 -right-5 grid h-24 w-10 -translate-y-1/2 place-items-center rounded-lg bg-panel/80 text-muted backdrop-blur hover:text-white"
            >
              <ChevronRight size={22} />
            </button>
          </>
        )}
      </div>
      {count > 1 && (
        <div className="mt-3 flex justify-center gap-1.5">
          {games.map((x, i) => (
            <button
              key={x.id}
              aria-label={`Show ${x.title}`}
              onClick={() => setIndex(i)}
              className={`h-1.5 rounded-full transition-all ${i === index % count ? 'w-6 bg-white' : 'w-3 bg-white/25 hover:bg-white/50'}`}
            />
          ))}
        </div>
      )}
    </section>
  )
}

/** Một hàng trong danh sách Store: ảnh ngang · tên + thể loại · ngày · giá. */
function GameRow({ game, active, onHover }: { game: GameInfo; active: boolean; onHover(): void }): React.JSX.Element {
  return (
    <li onMouseEnter={onHover}>
      <Link
        to={`/games/${game.id}`}
        className={`flex items-center gap-4 rounded-lg p-2 pr-4 transition ${active ? 'bg-white/10' : 'bg-panel hover:bg-white/5'}`}
      >
        <GameArt game={game} variant="banner" className="aspect-[16/7] w-44 shrink-0 rounded-md" />
        <div className="min-w-0 flex-1">
          <div className="truncate font-semibold">{game.title}</div>
          <div className="mt-1 truncate text-xs text-muted">{game.tags.join(', ') || game.developer}</div>
        </div>
        <div className="hidden w-32 shrink-0 text-right text-xs text-muted sm:block">{releaseLabel(game)}</div>
        <div className="w-28 shrink-0 text-right">
          <PriceTag game={game} />
        </div>
      </Link>
    </li>
  )
}

/** Cột xem nhanh bên phải (giống Steam): ảnh, mô tả ngắn, thể loại, ảnh chụp. */
function HoverPreview({ game }: { game: GameInfo }): React.JSX.Element {
  const shots = mediaOf(game).slice(1, 4)
  return (
    <aside className="sticky top-4 hidden h-fit flex-col gap-3 rounded-xl border border-line bg-panel p-4 lg:flex">
      <div className="font-display text-lg leading-tight font-bold">{game.title}</div>
      <div className="text-xs text-muted">{releaseLabel(game)}</div>
      <GameArt game={game} variant="banner" className="aspect-video w-full rounded-md" />
      <TagChips tags={game.tags} max={6} />
      {shots.length > 0 ? (
        shots.map((s) => <FadeImage key={s} src={s} alt="" className="aspect-video w-full rounded-md object-cover" draggable={false} />)
      ) : (
        <p className="line-clamp-6 text-sm leading-relaxed text-white/70">{game.description || game.tagline}</p>
      )}
    </aside>
  )
}
