import { FadeImage } from '../components/FadeImage'
import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, ChevronLeft, ChevronRight, Library } from 'lucide-react'
import type { GameInfo } from '@shared/catalog'
import { useCatalog } from '../state/catalog'
import { GameArt } from '../components/GameArt'
import { PlayButton } from '../components/PlayButton'
import { NewsList } from '../components/NewsList'
import { PriceTag, TagChips, mediaOf, releaseLabel } from '../components/StoreBits'
import { formatBytes, formatPrice } from '../lib/format'

/** Trang game trong Store (kiểu Steam): thư viện ảnh · thông tin · hộp Get/Buy/Play · mô tả · cấu hình. */
export default function GameDetail(): React.JSX.Element {
  const { id } = useParams()
  const navigate = useNavigate()
  const { games, news, installs, loading } = useCatalog()
  const game = games.find((g) => g.id === id)

  if (loading) return <div className="p-8 text-muted">Loading…</div>
  if (!game) return <div className="p-8 text-muted">Game not found.</div>

  const install = installs[game.id]
  const inLibrary = game.owned || Boolean(install?.installedVersion)
  const gameNews = news.filter((n) => n.gameId === game.id)
  const requirements = game.requirements.split('\n').map((l) => l.trim()).filter(Boolean)

  return (
    <div className="mx-auto max-w-6xl px-8 py-6">
      {/* Đường dẫn + tiêu đề */}
      <div className="mb-1 flex items-center gap-2 text-xs text-muted">
        <button onClick={() => navigate(-1)} className="inline-flex items-center gap-1 hover:text-white">
          <ArrowLeft size={14} /> Back
        </button>
        <span>·</span>
        <Link to="/" className="hover:text-white">
          Store
        </Link>
        {game.tags[0] && (
          <>
            <span>›</span>
            <span>{game.tags[0]}</span>
          </>
        )}
        <span>›</span>
        <span className="text-white/70">{game.title}</span>
      </div>
      <h1 className="mb-5 font-display text-4xl font-black tracking-tight">{game.title}</h1>

      {/* Thư viện ảnh + cột thông tin */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1fr_330px]">
        <MediaViewer game={game} />
        <aside className="flex flex-col gap-3">
          <GameArt game={game} variant="banner" className="aspect-[16/7.5] w-full rounded-lg" />
          <p className="text-sm leading-relaxed text-white/80">{game.tagline}</p>
          <dl className="grid grid-cols-[110px_1fr] gap-y-1.5 text-xs">
            <dt className="text-muted uppercase">Release date</dt>
            <dd>{releaseLabel(game)}</dd>
            <dt className="text-muted uppercase">Developer</dt>
            <dd className="text-brand">{game.developer}</dd>
            <dt className="text-muted uppercase">Publisher</dt>
            <dd className="text-brand">Orostride Studio</dd>
          </dl>
          <div className="text-xs text-muted uppercase">Tags</div>
          <TagChips tags={game.tags} max={8} />
        </aside>
      </div>

      {/* Hộp hành động kiểu Steam */}
      <div className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-line bg-gradient-to-r from-panel-2 to-panel p-5">
        <div>
          <div className="font-display text-xl font-bold">
            {inLibrary ? `${game.title} is in your library` : game.isFree ? `Play ${game.title}` : `Buy ${game.title}`}
          </div>
          <div className="mt-1 text-sm text-muted">
            {inLibrary ? (
              <Link to={`/library/${game.id}`} className="inline-flex items-center gap-1.5 hover:text-white">
                <Library size={14} /> Open in Library
              </Link>
            ) : game.isFree ? (
              'Free to play — add it to your library to download.'
            ) : (
              `${formatPrice(game)} · Purchases are coming soon.`
            )}
          </div>
        </div>
        <div className="flex items-center gap-3">
          {!inLibrary && <PriceTag game={game} size="lg" />}
          <PlayButton game={game} state={install} size="md" />
        </div>
      </div>

      {/* Mô tả + cấu hình  ·  thông tin phụ */}
      <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-[1fr_330px]">
        <div className="flex flex-col gap-8">
          <section>
            <SectionTitle>About this game</SectionTitle>
            <p className="leading-relaxed whitespace-pre-line text-white/80">{game.description || game.tagline}</p>
          </section>
          {requirements.length > 0 && (
            <section>
              <SectionTitle>System requirements</SectionTitle>
              <ul className="flex flex-col gap-1 text-sm">
                {requirements.map((line) => {
                  const i = line.indexOf(':')
                  return (
                    <li key={line}>
                      {i > 0 ? (
                        <>
                          <span className="text-muted">{line.slice(0, i + 1)}</span> {line.slice(i + 1).trim()}
                        </>
                      ) : (
                        line
                      )}
                    </li>
                  )
                })}
              </ul>
            </section>
          )}
          {gameNews.length > 0 && (
            <section>
              <SectionTitle>Recent news</SectionTitle>
              <NewsList news={gameNews} games={games} />
            </section>
          )}
        </div>
        <aside className="h-fit rounded-xl border border-line bg-panel p-4 text-sm">
          <Info label="Price" value={game.isFree ? 'Free to Play' : formatPrice(game)} />
          <Info label="Latest version" value={game.latestVersion ? `v${game.latestVersion}` : '—'} />
          <Info label="Download size" value={game.sizeBytes ? formatBytes(game.sizeBytes) : '—'} />
          <Info label="Platform" value="Windows" />
        </aside>
      </div>
    </div>
  )
}

/** Ảnh lớn + dải ảnh nhỏ; phím ← → để chuyển. */
function MediaViewer({ game }: { game: GameInfo }): React.JSX.Element {
  const media = mediaOf(game)
  const [i, setI] = useState(0)
  useEffect(() => setI(0), [game.id])
  useEffect(() => {
    if (media.length < 2) return
    const onKey = (e: KeyboardEvent): void => {
      if ((e.target as HTMLElement).tagName === 'INPUT') return
      if (e.key === 'ArrowRight') setI((x) => (x + 1) % media.length)
      if (e.key === 'ArrowLeft') setI((x) => (x - 1 + media.length) % media.length)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [media.length])

  if (media.length === 0) return <GameArt game={game} variant="banner" className="aspect-video w-full rounded-lg" />
  const current = media[Math.min(i, media.length - 1)]!

  return (
    <div className="flex min-w-0 flex-col gap-2">
      <div className="group relative aspect-video overflow-hidden rounded-lg bg-black">
        <FadeImage key={current} src={current} alt="" className="size-full object-cover" draggable={false} />
        {media.length > 1 && (
          <>
            <button
              aria-label="Previous screenshot"
              onClick={() => setI((x) => (x - 1 + media.length) % media.length)}
              className="absolute top-1/2 left-2 grid size-10 -translate-y-1/2 place-items-center rounded-full bg-black/50 opacity-0 transition group-hover:opacity-100 hover:bg-black/70"
            >
              <ChevronLeft size={20} />
            </button>
            <button
              aria-label="Next screenshot"
              onClick={() => setI((x) => (x + 1) % media.length)}
              className="absolute top-1/2 right-2 grid size-10 -translate-y-1/2 place-items-center rounded-full bg-black/50 opacity-0 transition group-hover:opacity-100 hover:bg-black/70"
            >
              <ChevronRight size={20} />
            </button>
          </>
        )}
      </div>
      {media.length > 1 && (
        <div className="flex gap-2 overflow-x-auto pb-1">
          {media.map((m, idx) => (
            <button
              key={m}
              onClick={() => setI(idx)}
              className={`aspect-video w-28 shrink-0 overflow-hidden rounded-md border-2 transition ${
                idx === i ? 'border-brand' : 'border-transparent opacity-60 hover:opacity-100'
              }`}
            >
              <FadeImage src={m} alt="" className="size-full object-cover" draggable={false} />
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

function SectionTitle({ children }: { children: React.ReactNode }): React.JSX.Element {
  return <h2 className="mb-3 border-b border-line pb-2 font-display text-sm font-bold tracking-[0.15em] text-white/90 uppercase">{children}</h2>
}

function Info({ label, value }: { label: string; value: string }): React.JSX.Element {
  return (
    <div className="flex justify-between gap-4 border-b border-line py-2 last:border-0">
      <span className="text-muted">{label}</span>
      <span className="text-right font-medium">{value}</span>
    </div>
  )
}
