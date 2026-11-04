import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Check, ChevronLeft, ChevronRight } from 'lucide-react'
import type { GameInfo } from '@shared/catalog'
import { useCatalog } from '../state/catalog'
import { GameArt } from '../components/GameArt'
import { PlayButton } from '../components/PlayButton'
import { NewsList } from '../components/NewsList'
import { formatPrice } from '../lib/format'

const ROTATE_MS = 7000

export default function Store(): React.JSX.Element {
  const { games, news, installs, loading } = useCatalog()

  if (loading) {
    return (
      <div className="flex flex-col gap-8 px-8 py-6">
        <div className="h-[420px] animate-pulse rounded-2xl bg-panel" />
        <div className="grid grid-cols-[repeat(auto-fill,minmax(180px,1fr))] gap-6">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="aspect-[3/4] animate-pulse rounded-xl bg-panel" />
          ))}
        </div>
      </div>
    )
  }
  if (games.length === 0) return <div className="p-8 text-muted">No games in the store yet.</div>

  const featured = games.filter((g) => g.featured)
  const heroes = featured.length > 0 ? featured : games.slice(0, 3)

  return (
    <div className="flex flex-col gap-10 px-8 py-6">
      <Hero games={heroes} installs={installs} />

      <section>
        <SectionTitle title="All games" />
        <div className="grid grid-cols-[repeat(auto-fill,minmax(180px,1fr))] gap-6">
          {games.map((g) => (
            <StoreCard key={g.id} game={g} />
          ))}
        </div>
      </section>

      {news.length > 0 && (
        <section>
          <SectionTitle title="Latest news" link="/news" />
          <NewsList news={news.slice(0, 3)} games={games} />
        </section>
      )}
    </div>
  )
}

/** Banner lớn, tự chuyển giữa các game nổi bật; dừng khi di chuột vào. */
function Hero({ games, installs }: { games: GameInfo[]; installs: ReturnType<typeof useCatalog>['installs'] }): React.JSX.Element {
  const [index, setIndex] = useState(0)
  const [paused, setPaused] = useState(false)
  const count = games.length
  const current = games[index % count]!

  useEffect(() => {
    if (paused || count < 2) return
    const t = window.setTimeout(() => setIndex((i) => (i + 1) % count), ROTATE_MS)
    return () => window.clearTimeout(t)
  }, [index, paused, count])

  const go = (d: number): void => setIndex((i) => (i + d + count) % count)

  return (
    <section
      className="group relative h-[440px] overflow-hidden rounded-2xl border border-line"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      {games.map((g, i) => (
        <div
          key={g.id}
          className={`absolute inset-0 transition-opacity duration-700 ${i === index % count ? 'opacity-100' : 'pointer-events-none opacity-0'}`}
        >
          <GameArt game={g} variant="banner" className="absolute inset-0 size-full" />
        </div>
      ))}
      <div className="absolute inset-0 bg-gradient-to-t from-bg via-bg/40 to-transparent" />
      <div className="absolute inset-0 bg-gradient-to-r from-bg/70 to-transparent" />

      <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-6 p-8">
        <div key={current.id} className="max-w-xl animate-[fadeIn_400ms_ease-out]">
          <div className="mb-3 flex items-center gap-2">
            <span className="rounded-full bg-white/10 px-3 py-1 text-xs font-semibold tracking-wider uppercase backdrop-blur">Featured</span>
            <PriceTag game={current} />
          </div>
          <Link to={`/games/${current.id}`} className="font-display text-5xl font-black tracking-tight hover:underline">
            {current.title}
          </Link>
          <p className="mt-2 text-lg text-white/80">{current.tagline}</p>
        </div>
        <PlayButton game={current} state={installs[current.id]} />
      </div>

      {count > 1 && (
        <>
          <button
            aria-label="Previous"
            onClick={() => go(-1)}
            className="absolute top-1/2 left-3 grid size-10 -translate-y-1/2 place-items-center rounded-full bg-black/40 opacity-0 backdrop-blur transition group-hover:opacity-100 hover:bg-black/60"
          >
            <ChevronLeft size={20} />
          </button>
          <button
            aria-label="Next"
            onClick={() => go(1)}
            className="absolute top-1/2 right-3 grid size-10 -translate-y-1/2 place-items-center rounded-full bg-black/40 opacity-0 backdrop-blur transition group-hover:opacity-100 hover:bg-black/60"
          >
            <ChevronRight size={20} />
          </button>
          <div className="absolute top-5 right-6 flex gap-1.5">
            {games.map((g, i) => (
              <button
                key={g.id}
                aria-label={`Show ${g.title}`}
                onClick={() => setIndex(i)}
                className={`h-1.5 rounded-full transition-all ${i === index % count ? 'w-6 bg-white' : 'w-1.5 bg-white/40 hover:bg-white/70'}`}
              />
            ))}
          </div>
        </>
      )}
    </section>
  )
}

function PriceTag({ game }: { game: GameInfo }): React.JSX.Element {
  if (game.owned) {
    return (
      <span className="flex items-center gap-1 rounded-full bg-green-500/20 px-2.5 py-1 text-xs font-semibold text-green-300 backdrop-blur">
        <Check size={12} /> In library
      </span>
    )
  }
  return (
    <span
      className={`rounded-full px-2.5 py-1 text-xs font-bold backdrop-blur ${game.isFree ? 'bg-brand/90 text-white' : 'bg-white/90 text-black'}`}
    >
      {formatPrice(game)}
    </span>
  )
}

/** Thẻ game trong Store: ảnh bìa, tên, giá (hoặc "In library"). Bấm để xem trang game. */
function StoreCard({ game }: { game: GameInfo }): React.JSX.Element {
  return (
    <Link to={`/games/${game.id}`} className="group flex flex-col gap-2">
      <div className="relative aspect-[3/4] overflow-hidden rounded-xl border border-line bg-panel transition duration-200 group-hover:-translate-y-1 group-hover:border-white/25 group-hover:shadow-xl group-hover:shadow-black/40">
        <GameArt game={game} variant="cover" className="absolute inset-0 size-full transition-transform duration-300 group-hover:scale-105" />
        <div className="absolute top-2 left-2">
          <PriceTag game={game} />
        </div>
      </div>
      <div className="min-w-0 px-0.5">
        <div className="truncate font-semibold group-hover:underline">{game.title}</div>
        <div className="truncate text-xs text-muted">{game.tags.join(' · ') || game.developer}</div>
      </div>
    </Link>
  )
}

function SectionTitle({ title, link }: { title: string; link?: string }): React.JSX.Element {
  return (
    <div className="mb-4 flex items-center justify-between">
      <h2 className="font-display text-xl font-bold">{title}</h2>
      {link && (
        <Link to={link} className="text-sm text-muted hover:text-white">
          See all
        </Link>
      )}
    </div>
  )
}
