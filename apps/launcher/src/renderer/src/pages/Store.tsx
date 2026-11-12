import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ArrowRight, Check, Search, Tag, X } from 'lucide-react'
import type { GameInfo } from '@shared/catalog'
import { useCatalog } from '../state/catalog'
import { GameArt } from '../components/GameArt'
import { NewsList } from '../components/NewsList'
import { PlayButton } from '../components/PlayButton'
import { FavoriteButton, isComingSoon, releaseLabel } from '../components/StoreBits'
import { QuickAction } from '../components/QuickAction'
import { CatalogError } from '../components/CatalogError'
import { formatBytes } from '../lib/format'

const ROTATE_MS = 9000

type Filter = 'all' | 'available' | 'installed' | 'soon'

const FILTERS: { key: Filter; label: string }[] = [
  { key: 'all', label: 'All games' },
  { key: 'available', label: 'Ready to download' },
  { key: 'installed', label: 'Installed' },
  { key: 'soon', label: 'Coming soon' }
]

const fold = (s: string): string => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/gi, 'd').toLowerCase()

/** Trang Games: game nổi bật + danh sách mọi game của studio (tải về ngay trên thẻ, bấm tim để thêm vào Library) + tin mới. */
export default function Store(): React.JSX.Element {
  const { games, installs, news, loading, error } = useCatalog()
  const [filter, setFilter] = useState<Filter>('all')
  const [query, setQuery] = useState('')
  // Thể loại đang lọc nằm trên đường dẫn (/store?tag=Action) — trang game bấm vào thể loại sẽ mở thẳng tới đây.
  const [params, setParams] = useSearchParams()
  const tag = params.get('tag')
  const setTag = (t: string | null): void => setParams(t ? { tag: t } : {}, { replace: true })

  /** Mọi thể loại của các game trong Store (không phân biệt hoa thường), sắp theo số game. */
  const genres = useMemo(() => {
    const count = new Map<string, { label: string; n: number }>()
    for (const g of games)
      for (const t of g.tags) {
        const k = fold(t)
        const c = count.get(k)
        count.set(k, { label: c?.label ?? t, n: (c?.n ?? 0) + 1 })
      }
    return [...count.values()].sort((a, b) => b.n - a.n || a.label.localeCompare(b.label))
  }, [games])

  const list = useMemo(() => {
    const q = fold(query.trim())
    return games
      .filter((g) =>
        filter === 'soon'
          ? isComingSoon(g)
          : filter === 'installed'
            ? Boolean(installs[g.id]?.installedVersion)
            : filter === 'available'
              ? !isComingSoon(g)
              : true
      )
      .filter((g) => !tag || g.tags.some((t) => fold(t) === fold(tag)))
      .filter((g) => !q || fold(g.title).includes(q) || g.tags.some((t) => fold(t).includes(q)))
  }, [games, installs, filter, query, tag])

  if (loading) {
    return (
      <div className="mx-auto flex max-w-6xl flex-col gap-8 px-10 pt-8">
        <div className="h-[340px] animate-pulse rounded-3xl bg-panel" />
        <div className="grid grid-cols-4 gap-6">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="aspect-[3/4] animate-pulse rounded-2xl bg-panel" />
          ))}
        </div>
      </div>
    )
  }

  if (error && games.length === 0) return <CatalogError message={error} />

  const featured = games.filter((g) => g.featured)
  const spotlight = featured.length > 0 ? featured : games.slice(0, 3)

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-12 px-10 pt-8 pb-16">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="text-xs font-semibold tracking-[0.25em] text-brand uppercase">Orostride Studio</div>
          <h1 className="mt-1 font-display text-4xl font-black tracking-tight">Games</h1>
        </div>
        <div className="relative w-80">
          <Search size={16} className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-muted" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search games"
            className="w-full rounded-full border border-line bg-panel py-2.5 pr-9 pl-11 text-sm outline-none focus:border-brand"
          />
          {query && (
            <button
              aria-label="Clear search"
              onClick={() => setQuery('')}
              className="absolute top-1/2 right-3 -translate-y-1/2 text-muted hover:text-fg"
            >
              <X size={15} />
            </button>
          )}
        </div>
      </header>

      {!query && !tag && spotlight.length > 0 && <Spotlight games={spotlight} />}

      <section>
        {tag && (
          <div className="mb-5 flex items-center gap-3">
            <h2 className="font-display text-2xl font-bold">{genres.find((x) => fold(x.label) === fold(tag))?.label ?? tag} games</h2>
            <button
              onClick={() => setTag(null)}
              className="flex items-center gap-1 rounded-full border border-line px-3 py-1 text-xs text-muted hover:border-fg/25 hover:text-fg"
            >
              <X size={12} /> Show all genres
            </button>
          </div>
        )}
        <div className="mb-4 flex flex-wrap gap-2">
          {FILTERS.map((f) => (
            <button
              key={f.key}
              onClick={() => setFilter(f.key)}
              className={`rounded-full px-4 py-1.5 text-sm font-semibold transition ${
                filter === f.key ? 'bg-brand text-on-brand' : 'border border-line text-fg/70 hover:border-fg/25 hover:text-fg'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
        {genres.length > 0 && (
          <div className="mb-6 flex flex-wrap items-center gap-2">
            <span className="mr-1 flex items-center gap-1.5 text-xs font-semibold tracking-[0.15em] text-muted uppercase">
              <Tag size={13} /> Genres
            </span>
            {genres.map((x) => {
              const active = !!tag && fold(tag) === fold(x.label)
              return (
                <button
                  key={x.label}
                  onClick={() => setTag(active ? null : x.label)}
                  className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                    active ? 'bg-fg text-bg' : 'bg-fg/5 text-fg/70 hover:bg-fg/10 hover:text-fg'
                  }`}
                >
                  {x.label} <span className={active ? 'text-bg/50' : 'text-fg/35'}>{x.n}</span>
                </button>
              )
            })}
          </div>
        )}
        {list.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-line py-16 text-center text-sm text-muted">
            {query
              ? `No games match "${query}".`
              : tag
                ? `No ${tag} games match these filters yet.`
                : filter === 'installed'
                  ? "You haven't installed any games yet."
                  : 'Nothing here yet.'}
          </div>
        ) : (
          <div className="grid grid-cols-[repeat(auto-fill,minmax(190px,1fr))] gap-6">
            {list.map((g) => (
              <Poster key={g.id} game={g} />
            ))}
          </div>
        )}
      </section>

      {news.length > 0 && (
        <section>
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-display text-xl font-bold">Latest news</h2>
            <Link to="/news" className="flex items-center gap-1 text-sm text-muted hover:text-fg">
              All news <ArrowRight size={14} />
            </Link>
          </div>
          <NewsList news={news.slice(0, 3)} games={games} />
        </section>
      )}
    </div>
  )
}

/** Thẻ lớn giới thiệu game nổi bật; nhiều game thì tự chuyển, dừng khi di chuột. */
function Spotlight({ games }: { games: GameInfo[] }): React.JSX.Element {
  const { installs } = useCatalog()
  const [index, setIndex] = useState(0)
  const [paused, setPaused] = useState(false)
  const count = games.length
  const g = games[index % count]!

  useEffect(() => {
    if (paused || count < 2) return
    const t = window.setTimeout(() => setIndex((i) => (i + 1) % count), ROTATE_MS)
    return () => window.clearTimeout(t)
  }, [index, paused, count])

  return (
    <section
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      className="relative h-[360px] overflow-hidden rounded-3xl border border-fg/5 bg-bg"
    >
      <GameArt key={g.id} game={g} variant="banner" className="hero-in absolute inset-0 size-full" />
      <div className="absolute inset-0 bg-gradient-to-r from-bg via-bg/70 to-transparent" />
      <div className="absolute inset-0 bg-gradient-to-t from-bg/80 to-transparent" />

      <div className="absolute inset-y-0 left-0 flex max-w-xl flex-col justify-end gap-4 p-10">
        <div className="text-xs font-semibold tracking-[0.2em] text-brand uppercase">{isComingSoon(g) ? releaseLabel(g) : 'Featured'}</div>
        <Link to={`/games/${g.id}`} className="font-display text-5xl leading-none font-black tracking-tight hover:underline">
          {g.title}
        </Link>
        {g.tagline && <p className="line-clamp-2 text-fg/80">{g.tagline}</p>}
        <div className="mt-2 flex items-center gap-4">
          <PlayButton game={g} state={installs[g.id]} size="md" />
          <Link to={`/games/${g.id}`} className="flex items-center gap-1.5 text-sm font-semibold text-fg/70 hover:text-fg">
            View game <ArrowRight size={15} />
          </Link>
        </div>
      </div>

      {count > 1 && (
        <div className="absolute right-8 bottom-8 flex gap-1.5">
          {games.map((x, i) => (
            <button
              key={x.id}
              aria-label={`Show ${x.title}`}
              onClick={() => setIndex(i)}
              className={`h-1.5 rounded-full transition-all ${i === index % count ? 'w-7 bg-brand' : 'w-3 bg-fg/30 hover:bg-fg/60'}`}
            />
          ))}
        </div>
      )}
    </section>
  )
}

/** Poster dọc: ảnh bìa, tên, thể loại; nút tim (yêu thích) và nút tải / chơi ngay trên thẻ. */
function Poster({ game }: { game: GameInfo }): React.JSX.Element {
  const { installs } = useCatalog()
  const state = installs[game.id]
  const installed = Boolean(state?.installedVersion)
  const sub = [game.tags.slice(0, 2).join(' · ') || releaseLabel(game), !installed && game.sizeBytes ? formatBytes(game.sizeBytes) : null]
    .filter(Boolean)
    .join(' · ')
  return (
    <div className="group flex flex-col gap-3">
      <Link
        to={`/games/${game.id}`}
        className="relative block aspect-[3/4] overflow-hidden rounded-2xl border border-fg/5 transition duration-300 group-hover:-translate-y-1 group-hover:border-brand/60 group-hover:shadow-2xl group-hover:shadow-black/60"
      >
        <GameArt game={game} variant="cover" className="absolute inset-0 size-full transition duration-500 group-hover:scale-105" />
        <div className="absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-black/80 to-transparent" />
        <div className="absolute top-3 right-3">
          <FavoriteButton gameId={game.id} />
        </div>
        {installed && (
          <span className="absolute top-3 left-3 inline-flex items-center gap-1 rounded-full bg-black/60 px-2.5 py-1 text-xs font-semibold text-emerald-300 backdrop-blur">
            <Check size={12} /> Installed
          </span>
        )}
        <div className="absolute right-3 bottom-3" onClick={(e) => e.preventDefault()}>
          <QuickAction game={game} state={state} />
        </div>
      </Link>
      <div className="px-1">
        <Link to={`/games/${game.id}`} className="block truncate font-semibold hover:text-brand">
          {game.title}
        </Link>
        <div className="truncate text-xs text-muted">{sub}</div>
      </div>
    </div>
  )
}
