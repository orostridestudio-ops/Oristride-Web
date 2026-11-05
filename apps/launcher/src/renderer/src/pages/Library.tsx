import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Loader2, Search, ShoppingBag, X } from 'lucide-react'
import type { GameInfo, InstallState } from '@shared/catalog'
import { useCatalog } from '../state/catalog'
import { GameArt } from '../components/GameArt'
import { formatBytes } from '../lib/format'
import { isBusy, statusLabel } from '../lib/installStatus'
import { isInLibrary, sortByRecent } from '../lib/recent'
import { useGameAction } from '../lib/useGameAction'

type Filter = 'all' | 'installed' | 'not-installed' | 'updates'
type Sort = 'recent' | 'name'

const fold = (s: string): string => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/gi, 'd').toLowerCase()

/** "Vừa xong" / "3 giờ trước" / "Hôm qua" / ngày. */
function playedLabel(iso?: string): string {
  if (!iso) return 'Never played'
  const mins = (Date.now() - new Date(iso).getTime()) / 60_000
  if (mins < 2) return 'Played just now'
  if (mins < 60) return `Played ${Math.floor(mins)} min ago`
  const hours = mins / 60
  if (hours < 24) return `Played ${Math.floor(hours)} h ago`
  if (hours < 48) return 'Played yesterday'
  return `Played ${new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`
}

/** Library: mọi game của người chơi — game vừa chơi ở trên cùng, mỗi thẻ có nút chơi ngay. */
export default function Library(): React.JSX.Element {
  const { games, installs, loading } = useCatalog()
  const [filter, setFilter] = useState<Filter>('all')
  const [sort, setSort] = useState<Sort>('recent')
  const [query, setQuery] = useState('')

  const mine = useMemo(
    () =>
      sortByRecent(
        games.filter((g) => isInLibrary(g, installs[g.id])),
        installs
      ),
    [games, installs]
  )
  const recent = mine.filter((g) => installs[g.id]?.lastPlayedAt).slice(0, 3)

  const list = useMemo(() => {
    const q = fold(query.trim())
    const installed = (g: GameInfo): boolean => Boolean(installs[g.id]?.installedVersion) || isBusy(installs[g.id]?.status)
    const out = mine
      .filter((g) =>
        filter === 'installed'
          ? installed(g)
          : filter === 'not-installed'
            ? !installed(g)
            : filter === 'updates'
              ? installs[g.id]?.status === 'update-available'
              : true
      )
      .filter((g) => !q || fold(g.title).includes(q))
    return sort === 'name' ? [...out].sort((a, b) => a.title.localeCompare(b.title)) : out
  }, [mine, installs, filter, sort, query])

  if (loading) return <div className="p-10 pt-14 text-muted">Loading…</div>

  if (mine.length === 0) {
    return (
      <div className="grid h-full place-items-center p-8">
        <div className="flex flex-col items-center gap-4 text-center">
          <ShoppingBag size={44} className="text-muted" />
          <div>
            <div className="font-display text-2xl font-bold">Your library is empty</div>
            <p className="mt-1 text-sm text-muted">Get a game from the Store and it shows up here.</p>
          </div>
          <Link to="/store" className="rounded-xl bg-brand px-5 py-2.5 text-sm font-bold text-on-brand hover:bg-brand-hover">
            Browse the Store
          </Link>
        </div>
      </div>
    )
  }

  const updates = mine.filter((g) => installs[g.id]?.status === 'update-available').length
  const filters: { key: Filter; label: string }[] = [
    { key: 'all', label: `All (${mine.length})` },
    { key: 'installed', label: 'Installed' },
    { key: 'not-installed', label: 'Not installed' },
    ...(updates ? [{ key: 'updates' as const, label: `Updates (${updates})` }] : [])
  ]

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-12 px-10 pt-14 pb-16">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="text-xs font-semibold tracking-[0.25em] text-brand uppercase">Your games</div>
          <h1 className="mt-1 font-display text-4xl font-black tracking-tight">Library</h1>
        </div>
        <div className="relative w-72">
          <Search size={16} className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-muted" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search your games"
            className="w-full rounded-full border border-line bg-panel py-2.5 pr-9 pl-11 text-sm outline-none focus:border-brand"
          />
          {query && (
            <button
              aria-label="Clear search"
              onClick={() => setQuery('')}
              className="absolute top-1/2 right-3 -translate-y-1/2 text-muted hover:text-white"
            >
              <X size={15} />
            </button>
          )}
        </div>
      </header>

      {!query && filter === 'all' && recent.length > 0 && (
        <section>
          <SectionTitle>Jump back in</SectionTitle>
          <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
            {recent.map((g, i) => (
              <GameCard key={g.id} game={g} state={installs[g.id]} big={i === 0} />
            ))}
          </div>
        </section>
      )}

      <section>
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            {filters.map((f) => (
              <button
                key={f.key}
                onClick={() => setFilter(f.key)}
                className={`rounded-full px-4 py-1.5 text-sm font-semibold transition ${
                  filter === f.key ? 'bg-brand text-on-brand' : 'border border-line text-white/70 hover:border-white/25 hover:text-white'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
          <label className="flex items-center gap-2 text-sm text-muted">
            Sort by
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value as Sort)}
              className="rounded-lg border border-line bg-panel px-2.5 py-1.5 text-sm text-white outline-none focus:border-brand"
            >
              <option value="recent">Recently played</option>
              <option value="name">Name</option>
            </select>
          </label>
        </div>
        {list.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-line py-14 text-center text-sm text-muted">
            {query ? `No games match "${query}".` : 'No games here.'}
          </div>
        ) : (
          <div className="grid grid-cols-[repeat(auto-fill,minmax(250px,1fr))] gap-5">
            {list.map((g) => (
              <GameCard key={g.id} game={g} state={installs[g.id]} />
            ))}
          </div>
        )}
      </section>
    </div>
  )
}

function SectionTitle({ children }: { children: React.ReactNode }): React.JSX.Element {
  return (
    <h2 className="mb-4 flex items-center gap-3 text-xs font-semibold tracking-[0.2em] text-muted uppercase">
      <span className="h-px w-6 bg-brand" />
      {children}
    </h2>
  )
}

/** Thẻ game: ảnh ngang, tên, tình trạng, nút chơi / cài / cập nhật ngay trên thẻ. */
function GameCard({ game, state, big = false }: { game: GameInfo; state?: InstallState; big?: boolean }): React.JSX.Element {
  const busy = isBusy(state?.status)
  const installed = Boolean(state?.installedVersion)
  const pct = Math.floor((state?.progress ?? 0) * 100)
  const sub = busy
    ? `${statusLabel(state)} · ${pct}%`
    : state?.status === 'update-available'
      ? 'Update available'
      : state?.status === 'running'
        ? 'Playing now'
        : installed
          ? playedLabel(state?.lastPlayedAt)
          : `Not installed${game.sizeBytes ? ` · ${formatBytes(game.sizeBytes)}` : ''}`

  return (
    <div
      className={`group relative overflow-hidden rounded-2xl border border-white/5 bg-panel transition hover:border-brand/50 ${big ? 'md:col-span-2 md:row-span-1' : ''}`}
    >
      <Link to={`/games/${game.id}`} className="block" aria-label={game.title}>
        <GameArt
          game={game}
          variant="banner"
          className={`w-full transition duration-500 group-hover:scale-[1.03] ${big ? 'aspect-[21/9]' : 'aspect-video'} ${installed || busy ? '' : 'opacity-60 saturate-[.4]'}`}
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/20 to-transparent" />
      </Link>
      {busy && (
        <div className="absolute inset-x-0 top-0 h-1 bg-white/10">
          <div className={`h-full ${state?.status === 'paused' ? 'bg-white/40' : 'bg-brand'}`} style={{ width: `${pct}%` }} />
        </div>
      )}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 p-4">
        <div className="min-w-0">
          <div className={`truncate font-display font-bold ${big ? 'text-2xl' : 'text-base'}`}>{game.title}</div>
          <div className={`truncate text-xs ${state?.status === 'update-available' ? 'text-brand' : 'text-white/60'}`}>{sub}</div>
        </div>
        <div className="pointer-events-auto shrink-0">
          <QuickAction game={game} state={state} />
        </div>
      </div>
    </div>
  )
}

/** Nút nhỏ trên thẻ: Play / Install / Update…; đang tải thì bấm để mở trang game (có tạm dừng / huỷ). */
function QuickAction({ game, state }: { game: GameInfo; state?: InstallState }): React.JSX.Element | null {
  const action = useGameAction(game, state)
  if (isBusy(state?.status)) {
    return (
      <Link to={`/games/${game.id}`} className="rounded-lg bg-black/50 px-3 py-1.5 text-xs font-semibold backdrop-blur hover:bg-black/70">
        View
      </Link>
    )
  }
  const { label, Icon, run, pending, passive } = action
  if (!run && !passive) return null
  return (
    <button
      onClick={run ? () => void run() : undefined}
      disabled={pending || !run}
      title={action.error ?? undefined}
      className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold tracking-wider transition ${
        passive ? 'cursor-default bg-white/15 text-white' : 'bg-brand text-on-brand hover:bg-brand-hover'
      }`}
    >
      {pending ? (
        <Loader2 size={14} className="animate-spin" />
      ) : (
        <Icon size={14} fill={state?.status === 'installed' ? 'currentColor' : 'none'} />
      )}
      {label}
    </button>
  )
}
