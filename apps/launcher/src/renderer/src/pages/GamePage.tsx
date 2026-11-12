import { useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ChevronLeft, ChevronRight, FolderOpen, MoreHorizontal, ShieldCheck, ShoppingBag, Trash2 } from 'lucide-react'
import type { GameInfo, InstallState } from '@shared/catalog'
import type { ActionResult } from '@shared/ipc'
import { useCatalog } from '../state/catalog'
import { FadeImage } from '../components/FadeImage'
import { GameArt } from '../components/GameArt'
import { NewsList } from '../components/NewsList'
import { PlayButton } from '../components/PlayButton'
import { PriceTag, mediaOf, releaseLabel } from '../components/StoreBits'
import { formatBytes, formatPrice } from '../lib/format'
import { isBusy, statusLabel } from '../lib/installStatus'
import { useUninstall } from '../lib/useUninstall'
import { rememberGame } from '../lib/lastGame'

/**
 * Trang của một game — vừa là chỗ chơi (đã có game) vừa là trang giới thiệu (chưa có):
 * ảnh lớn tràn màn hình, nút Play / Install / Update / Get ngay trên ảnh, bên dưới là ảnh chụp,
 * giới thiệu, tin tức và thông số.
 */
export default function GamePage(): React.JSX.Element {
  const { id } = useParams()
  const { games, installs, news, loading } = useCatalog()
  const game = games.find((g) => g.id === id)
  const state = game ? installs[game.id] : undefined
  const inLibrary = Boolean(game && (game.owned || state?.installedVersion || isBusy(state?.status)))

  useEffect(() => {
    if (game && inLibrary) rememberGame(game.id)
  }, [game, inLibrary])

  if (loading) return <div className="h-[60vh] animate-pulse bg-panel" />
  if (!game) {
    return (
      <div className="grid h-full place-items-center p-8 text-center">
        <div className="flex flex-col items-center gap-3">
          <div className="font-display text-2xl font-bold">This game isn't available</div>
          <Link to="/store" className="flex items-center gap-2 text-sm text-brand hover:underline">
            <ShoppingBag size={16} /> Browse the store
          </Link>
        </div>
      </div>
    )
  }

  const gameNews = news.filter((n) => n.gameId === game.id)
  const media = mediaOf(game).slice(1)
  const requirements = game.requirements
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)

  return (
    <div className="pb-16">
      <Hero game={game} state={state} inLibrary={inLibrary} />

      <div className="mx-auto grid max-w-6xl grid-cols-1 gap-10 px-10 pt-10 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="flex min-w-0 flex-col gap-10">
          {media.length > 0 && (
            <Section title="Screenshots">
              <MediaViewer media={media} />
            </Section>
          )}
          <Section title="About the game">
            <p className="leading-relaxed whitespace-pre-line text-fg/80">{game.description || game.tagline || 'No description yet.'}</p>
          </Section>
          {gameNews.length > 0 && (
            <Section title="News">
              <NewsList news={gameNews} games={games} />
            </Section>
          )}
        </div>

        <aside className="flex flex-col gap-4">
          <div className="rounded-2xl border border-line bg-panel p-5 text-sm">
            <Info label="Developer" value={game.developer} />
            <Info label="Release date" value={releaseLabel(game)} />
            <Info label="Price" value={game.isFree ? 'Free to play' : formatPrice(game)} />
            <Info label="Latest version" value={game.latestVersion ? `v${game.latestVersion}` : '—'} />
            {state?.installedVersion && <Info label="Installed" value={`v${state.installedVersion}`} />}
            <Info
              label={state?.installedSize ? 'Size on disk' : 'Download size'}
              value={state?.installedSize ? formatBytes(state.installedSize) : game.sizeBytes ? formatBytes(game.sizeBytes) : '—'}
            />
            <Info label="Platform" value="Windows" />
          </div>
          {game.tags.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {game.tags.map((t) => (
                <Link
                  key={t}
                  to={`/store?tag=${encodeURIComponent(t)}`}
                  title={`More ${t} games`}
                  className="rounded-full border border-line px-3 py-1 text-xs text-fg/70 transition hover:border-brand hover:text-fg"
                >
                  {t}
                </Link>
              ))}
            </div>
          )}
          {requirements.length > 0 && (
            <div className="rounded-2xl border border-line bg-panel p-5">
              <div className="mb-3 text-xs font-semibold tracking-[0.15em] text-muted uppercase">System requirements</div>
              <ul className="flex flex-col gap-1.5 text-sm">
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
            </div>
          )}
        </aside>
      </div>
    </div>
  )
}

/** Ảnh game tràn màn hình, tên game và nút hành động chính đặt ngay trên ảnh. */
function Hero({ game, state, inLibrary }: { game: GameInfo; state?: InstallState; inLibrary: boolean }): React.JSX.Element {
  const installed = Boolean(state?.installedVersion)
  const busy = isBusy(state?.status)
  // Ảnh banner luôn tông tối (kể cả giao diện sáng): phủ màu sáng lên ảnh làm ảnh bệt và mờ.
  return (
    <section className="relative h-[min(66vh,600px)] min-h-[420px] bg-bg">
      <div className="absolute inset-0 overflow-hidden">
        <GameArt key={game.id} game={game} variant="banner" className="hero-in absolute inset-0 size-full" />
        <div className="absolute inset-0 bg-gradient-to-t from-bg via-bg/35 to-transparent" />
        <div className="absolute inset-y-0 left-0 w-2/3 bg-gradient-to-r from-bg/85 via-bg/30 to-transparent" />
      </div>

      <div className="absolute inset-x-0 bottom-0 mx-auto max-w-6xl px-10 pb-10">
        <div className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-semibold tracking-[0.18em] text-fg/60 uppercase">
          <span className="text-brand">{game.developer}</span>
          {game.tags.slice(0, 3).map((t) => (
            <Link key={t} to={`/store?tag=${encodeURIComponent(t)}`} className="transition hover:text-fg">
              · {t}
            </Link>
          ))}
        </div>
        <h1 className="max-w-3xl font-display text-6xl leading-[0.95] font-black tracking-tight drop-shadow-[0_4px_24px_rgba(0,0,0,0.6)]">
          {game.title}
        </h1>
        {game.tagline && <p className="mt-4 line-clamp-2 max-w-2xl text-lg text-fg/80">{game.tagline}</p>}

        <div className="mt-7 flex flex-wrap items-end gap-x-8 gap-y-4">
          <PlayButton game={game} state={state} size="lg" />
          {!busy && (
            <div className="flex items-center gap-8 pb-2">
              {inLibrary ? (
                <Stat label="Status" value={installed ? statusLabel(state) : 'Not installed'} />
              ) : (
                <PriceTag game={game} size="lg" />
              )}
              {installed && <Stat label="Version" value={`v${state?.installedVersion}`} />}
              {!installed && game.sizeBytes ? <Stat label="Download" value={formatBytes(game.sizeBytes)} /> : null}
            </div>
          )}
          {installed && (
            <div className="pb-2">
              <ManageMenu game={game} state={state} />
            </div>
          )}
        </div>
      </div>
    </section>
  )
}

function Stat({ label, value }: { label: string; value: string }): React.JSX.Element {
  return (
    <div className="text-sm">
      <div className="text-[11px] tracking-[0.15em] text-fg/50 uppercase">{label}</div>
      <div className="font-semibold">{value}</div>
    </div>
  )
}

function Section({ title, children }: { title: string; children: React.ReactNode }): React.JSX.Element {
  return (
    <section>
      <h2 className="mb-4 flex items-center gap-3 text-xs font-semibold tracking-[0.2em] text-muted uppercase">
        <span className="h-px w-6 bg-brand" />
        {title}
      </h2>
      {children}
    </section>
  )
}

function Info({ label, value }: { label: string; value: string }): React.JSX.Element {
  return (
    <div className="flex justify-between gap-4 border-b border-line py-2.5 first:pt-0 last:border-0 last:pb-0">
      <span className="text-muted">{label}</span>
      <span className="text-right font-medium">{value}</span>
    </div>
  )
}

/** Ảnh lớn + dải ảnh nhỏ; phím ← → để chuyển. */
function MediaViewer({ media }: { media: string[] }): React.JSX.Element {
  const [i, setI] = useState(0)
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

  const current = media[Math.min(i, media.length - 1)]!
  return (
    <div className="flex flex-col gap-3">
      {/* Khung 16:9 cố định cho bố cục ổn định, nhưng ảnh luôn hiện TRỌN VẸN (không cắt) dù tỉ lệ nào;
          phần trống hai bên lấp bằng chính ảnh đó phóng to, làm mờ và tối đi. */}
      <div className="group relative aspect-video overflow-hidden rounded-2xl bg-black">
        <img
          key={`bg-${current}`}
          src={current}
          alt=""
          aria-hidden="true"
          draggable={false}
          className="absolute inset-0 size-full scale-110 object-cover opacity-50 blur-2xl"
        />
        <FadeImage key={current} src={current} alt="" className="relative size-full object-contain" draggable={false} />
        {media.length > 1 && (
          <>
            <button
              aria-label="Previous screenshot"
              onClick={() => setI((x) => (x - 1 + media.length) % media.length)}
              className="absolute top-1/2 left-3 grid size-10 -translate-y-1/2 place-items-center rounded-full bg-black/50 opacity-0 transition group-hover:opacity-100 hover:bg-black/70"
            >
              <ChevronLeft size={20} />
            </button>
            <button
              aria-label="Next screenshot"
              onClick={() => setI((x) => (x + 1) % media.length)}
              className="absolute top-1/2 right-3 grid size-10 -translate-y-1/2 place-items-center rounded-full bg-black/50 opacity-0 transition group-hover:opacity-100 hover:bg-black/70"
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
              className={`aspect-video w-28 shrink-0 overflow-hidden rounded-lg border-2 transition ${
                idx === i ? 'border-brand' : 'border-transparent opacity-50 hover:opacity-100'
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

/** Nút "…" → Kiểm tra & sửa file · Mở thư mục · Gỡ cài đặt. */
function ManageMenu({ game, state }: { game: GameInfo; state?: InstallState }): React.JSX.Element {
  const [open, setOpen] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const ref = useRef<HTMLDivElement>(null)
  const api = window.launcher.install
  const uninstall = useUninstall()
  const busy = isBusy(state?.status) || state?.status === 'running'

  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent): void => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false)
    }
    window.addEventListener('mousedown', onDown)
    return () => window.removeEventListener('mousedown', onDown)
  }, [open])

  const run = (fn: () => Promise<ActionResult>) => async (): Promise<void> => {
    setOpen(false)
    setError(null)
    const r = await fn()
    if (!r.ok) setError(r.error)
  }
  const item =
    'flex w-full items-center gap-3 rounded-md px-3 py-2 text-left text-sm transition hover:bg-fg/10 disabled:opacity-40 disabled:hover:bg-transparent'

  return (
    <div ref={ref} className="relative">
      <button
        aria-label="Manage game"
        title="Manage game"
        onClick={() => setOpen((v) => !v)}
        className={`grid size-11 place-items-center rounded-xl border border-fg/10 backdrop-blur transition ${open ? 'bg-fg/20' : 'bg-fg/5 hover:bg-fg/15'}`}
      >
        <MoreHorizontal size={18} />
      </button>
      {open && (
        <div className="absolute bottom-full left-0 z-30 mb-2 w-60 rounded-xl border border-line bg-panel-2 p-1.5 shadow-2xl shadow-black/60">
          <button className={item} disabled={busy} onClick={run(() => api.verify(game.id))}>
            <ShieldCheck size={16} className="text-muted" /> Verify &amp; repair files
          </button>
          <button className={item} onClick={run(() => api.openFolder(game.id))}>
            <FolderOpen size={16} className="text-muted" /> Open install folder
          </button>
          <button className={`${item} text-red-300`} disabled={busy} onClick={run(() => uninstall(game, state?.installPath))}>
            <Trash2 size={16} /> Uninstall
          </button>
        </div>
      )}
      {error && (
        <div className="absolute bottom-full left-0 mb-2 w-64 rounded-lg bg-red-500/15 px-3 py-2 text-xs text-red-300">{error}</div>
      )}
    </div>
  )
}
