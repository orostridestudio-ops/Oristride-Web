import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { FolderOpen, MoreHorizontal, Search, ShieldCheck, Store, Trash2, X } from 'lucide-react'
import type { GameInfo, InstallState } from '@shared/catalog'
import type { ActionResult } from '@shared/ipc'
import { useCatalog } from '../state/catalog'
import { GameArt } from '../components/GameArt'
import { PlayButton } from '../components/PlayButton'
import { NewsList } from '../components/NewsList'
import { formatBytes } from '../lib/format'
import { isBusy, statusLabel } from '../lib/installStatus'
import { useUninstall } from '../lib/useUninstall'

const fold = (s: string): string =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/gi, 'd')
    .toLowerCase()

/** Library kiểu Steam: danh sách game bên trái, chi tiết + nút PLAY bên phải. */
export default function Library(): React.JSX.Element {
  const { id } = useParams()
  const navigate = useNavigate()
  const { games, installs, loading } = useCatalog()
  const [query, setQuery] = useState('')

  const isInstalled = (g: GameInfo): boolean => Boolean(installs[g.id]?.installedVersion) || isBusy(installs[g.id]?.status)
  const mine = games.filter((g) => g.owned || isInstalled(g))
  const selected = mine.find((g) => g.id === id) ?? mine[0]

  // Mở Library không chọn game nào → chọn game đầu tiên.
  useEffect(() => {
    if (!id && selected) navigate(`/library/${selected.id}`, { replace: true })
  }, [id, selected, navigate])

  const q = fold(query.trim())
  const filtered = mine.filter((g) => !q || fold(g.title).includes(q))
  const installed = filtered.filter(isInstalled)
  const notInstalled = filtered.filter((g) => !isInstalled(g))

  if (loading) return <div className="p-8 text-muted">Loading…</div>

  if (mine.length === 0) {
    return (
      <div className="grid h-full place-items-center p-8">
        <div className="flex flex-col items-center gap-4 text-center">
          <Store size={44} className="text-muted" />
          <div>
            <div className="font-display text-2xl font-bold">Your library is empty</div>
            <p className="mt-1 text-sm text-muted">Get a game from the Store and it will show up here.</p>
          </div>
          <Link to="/" className="rounded-lg bg-brand px-5 py-2.5 text-sm font-bold text-white hover:bg-brand-hover">
            Browse the Store
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className="flex h-full min-h-0">
      <aside className="flex w-72 shrink-0 flex-col border-r border-line bg-panel">
        <div className="relative p-3">
          <Search size={15} className="pointer-events-none absolute top-1/2 left-6 -translate-y-1/2 text-muted" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search"
            className="w-full rounded-md border border-line bg-bg py-1.5 pr-7 pl-8 text-sm outline-none focus:border-brand"
          />
          {query && (
            <button aria-label="Clear search" onClick={() => setQuery('')} className="absolute top-1/2 right-5 -translate-y-1/2 text-muted hover:text-white">
              <X size={14} />
            </button>
          )}
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-3">
          <Group title="Installed" games={installed} installs={installs} selectedId={selected?.id} />
          <Group title="Not installed" games={notInstalled} installs={installs} selectedId={selected?.id} />
          {filtered.length === 0 && <p className="px-3 py-4 text-sm text-muted">No games match "{query}".</p>}
        </div>
      </aside>

      <section className="min-w-0 flex-1 overflow-y-auto">{selected && <GamePane key={selected.id} game={selected} state={installs[selected.id]} />}</section>
    </div>
  )
}

function Group({
  title,
  games,
  installs,
  selectedId
}: {
  title: string
  games: GameInfo[]
  installs: Record<string, InstallState>
  selectedId?: string
}): React.JSX.Element | null {
  if (games.length === 0) return null
  return (
    <div className="mt-2">
      <div className="px-3 py-1.5 text-[11px] font-semibold tracking-wider text-muted uppercase">
        {title} ({games.length})
      </div>
      {games.map((g) => {
        const s = installs[g.id]
        const busy = isBusy(s?.status)
        const pct = Math.floor((s?.progress ?? 0) * 100)
        const installed = Boolean(s?.installedVersion) || busy
        return (
          <Link
            key={g.id}
            to={`/library/${g.id}`}
            className={`flex items-center gap-2.5 rounded-md px-2 py-1.5 transition ${g.id === selectedId ? 'bg-brand/20 text-white' : 'hover:bg-white/5'}`}
          >
            <GameArt game={g} variant="cover" className={`size-7 shrink-0 rounded ${installed ? '' : 'opacity-50 grayscale'}`} />
            <div className="min-w-0 flex-1">
              <div className={`truncate text-sm ${installed ? '' : 'text-muted'}`}>{g.title}</div>
              {busy && (
                <div className="mt-1 h-0.5 overflow-hidden rounded-full bg-white/10">
                  <div className={`h-full ${s?.status === 'paused' ? 'bg-white/40' : 'bg-brand'}`} style={{ width: `${pct}%` }} />
                </div>
              )}
            </div>
            {busy && <span className="text-[11px] text-muted">{pct}%</span>}
            {s?.status === 'update-available' && <span className="size-2 shrink-0 rounded-full bg-brand" title="Update available" />}
            {s?.status === 'running' && <span className="size-2 shrink-0 rounded-full bg-sky-400" title="Running" />}
          </Link>
        )
      })}
    </div>
  )
}

function GamePane({ game, state }: { game: GameInfo; state?: InstallState }): React.JSX.Element {
  const { news, games } = useCatalog()
  const gameNews = news.filter((n) => n.gameId === game.id)
  const installed = Boolean(state?.installedVersion)

  return (
    <div className="animate-[fadeIn_200ms_ease-out]">
      <div className="relative h-80">
        <GameArt game={game} variant="banner" className="absolute inset-0 size-full" />
        <div className="absolute inset-0 bg-gradient-to-t from-bg via-bg/30 to-transparent" />
        <h1 className="absolute bottom-6 left-8 font-display text-5xl font-black tracking-tight drop-shadow-lg">{game.title}</h1>
      </div>

      {/* Thanh hành động */}
      <div className="flex flex-wrap items-center gap-6 border-b border-line bg-panel px-8 py-4">
        <PlayButton game={game} state={state} size="md" />
        <Stat label="Status" value={installed || isBusy(state?.status) ? statusLabel(state) : 'Not installed'} />
        {installed && <Stat label="Version" value={`v${state?.installedVersion}`} />}
        <Stat label="Size" value={state?.installedSize ? formatBytes(state.installedSize) : game.sizeBytes ? formatBytes(game.sizeBytes) : '—'} />
        <div className="flex-1" />
        <Link to={`/games/${game.id}`} className="rounded-lg px-3 py-2 text-sm text-muted hover:bg-white/5 hover:text-white">
          Store page
        </Link>
        {installed && <ManageMenu game={game} state={state} />}
      </div>

      <div className="grid grid-cols-1 gap-8 px-8 py-6 xl:grid-cols-[1fr_300px]">
        <section>
          <h2 className="mb-3 font-display text-sm font-bold tracking-[0.15em] text-white/90 uppercase">Recent news</h2>
          {gameNews.length > 0 ? <NewsList news={gameNews} games={games} /> : <p className="text-sm text-muted">No news for this game yet.</p>}
        </section>
        <aside className="h-fit rounded-xl border border-line bg-panel p-4 text-sm leading-relaxed text-white/70">
          <div className="mb-1 font-semibold text-white">{game.tagline}</div>
          <p className="line-clamp-6">{game.description}</p>
        </aside>
      </div>
    </div>
  )
}

function Stat({ label, value }: { label: string; value: string }): React.JSX.Element {
  return (
    <div className="text-sm">
      <div className="text-[11px] tracking-wider text-muted uppercase">{label}</div>
      <div className="font-semibold">{value}</div>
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
  const item = 'flex w-full items-center gap-3 rounded-md px-3 py-2 text-left text-sm transition hover:bg-white/10 disabled:opacity-40 disabled:hover:bg-transparent'

  return (
    <div ref={ref} className="relative">
      <button
        aria-label="Manage"
        title="Manage"
        onClick={() => setOpen((v) => !v)}
        className={`grid size-10 place-items-center rounded-lg transition ${open ? 'bg-white/15' : 'bg-white/5 hover:bg-white/10'}`}
      >
        <MoreHorizontal size={18} />
      </button>
      {open && (
        <div className="absolute top-full right-0 z-30 mt-2 w-60 rounded-xl border border-line bg-panel-2 p-1.5 shadow-2xl shadow-black/60">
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
      {error && <div className="absolute top-full right-0 mt-2 w-64 rounded-lg bg-red-500/15 px-3 py-2 text-xs text-red-300">{error}</div>}
    </div>
  )
}
