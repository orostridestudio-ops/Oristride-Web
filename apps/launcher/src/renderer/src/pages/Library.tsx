import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Search, Store, X } from 'lucide-react'
import { useCatalog } from '../state/catalog'
import { GameCard } from '../components/GameCard'
import { isBusy } from '../lib/installStatus'

type Filter = 'all' | 'installed'

/** Bỏ dấu để tìm không phân biệt dấu. */
const fold = (s: string): string =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/gi, 'd')
    .toLowerCase()

/** Library = game người chơi sở hữu (đã Get / đã mua), cộng game đã cài sẵn trên máy. */
export default function Library(): React.JSX.Element {
  const { games, installs, loading } = useCatalog()
  const [filter, setFilter] = useState<Filter>('all')
  const [query, setQuery] = useState('')

  const isInstalled = (id: string): boolean => Boolean(installs[id]?.installedVersion) || isBusy(installs[id]?.status)
  const mine = games.filter((g) => g.owned || isInstalled(g.id))
  const installedCount = mine.filter((g) => isInstalled(g.id)).length

  const shown = useMemo(() => {
    const q = fold(query.trim())
    return mine.filter(
      (g) =>
        (filter === 'all' || isInstalled(g.id)) &&
        (!q || fold(g.title).includes(q) || g.tags.some((t) => fold(t).includes(q)))
    )
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [games, installs, filter, query])

  return (
    <div className="px-8 py-6">
      <div className="mb-6 flex flex-wrap items-center gap-4">
        <h1 className="mr-auto font-display text-3xl font-bold">Library</h1>
        <div className="flex rounded-lg bg-panel p-1 text-sm">
          <Tab active={filter === 'all'} onClick={() => setFilter('all')}>
            All <span className="text-muted">{mine.length}</span>
          </Tab>
          <Tab active={filter === 'installed'} onClick={() => setFilter('installed')}>
            Installed <span className="text-muted">{installedCount}</span>
          </Tab>
        </div>
        <div className="relative w-64">
          <Search size={16} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search your games…"
            className="w-full rounded-lg border border-line bg-panel py-2 pr-8 pl-9 text-sm outline-none focus:border-brand"
          />
          {query && (
            <button
              aria-label="Clear search"
              onClick={() => setQuery('')}
              className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-0.5 text-muted hover:text-white"
            >
              <X size={14} />
            </button>
          )}
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(180px,1fr))] gap-6">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="flex flex-col gap-2">
              <div className="aspect-[3/4] animate-pulse rounded-xl bg-panel" />
              <div className="h-4 w-2/3 animate-pulse rounded bg-panel" />
            </div>
          ))}
        </div>
      ) : mine.length === 0 ? (
        <div className="flex flex-col items-center gap-4 rounded-2xl border border-dashed border-line py-20 text-center">
          <Store size={40} className="text-muted" />
          <div>
            <div className="font-display text-xl font-bold">Your library is empty</div>
            <p className="mt-1 text-sm text-muted">Get a game from the Store and it will show up here.</p>
          </div>
          <Link to="/" className="rounded-lg bg-brand px-5 py-2.5 text-sm font-bold text-white hover:bg-brand-hover">
            Browse the Store
          </Link>
        </div>
      ) : shown.length === 0 ? (
        <div className="grid place-items-center rounded-xl border border-dashed border-line py-20 text-center text-muted">
          {query ? `No games match "${query}".` : 'No installed games yet.'}
        </div>
      ) : (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(180px,1fr))] gap-6">
          {shown.map((g) => (
            <GameCard key={g.id} game={g} state={installs[g.id]} />
          ))}
        </div>
      )}
    </div>
  )
}

function Tab({ active, onClick, children }: { active: boolean; onClick(): void; children: React.ReactNode }): React.JSX.Element {
  return (
    <button
      onClick={onClick}
      className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 transition ${active ? 'bg-white/10 text-white' : 'text-muted hover:text-white'}`}
    >
      {children}
    </button>
  )
}
