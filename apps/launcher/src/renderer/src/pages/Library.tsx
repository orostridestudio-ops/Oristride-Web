import { useMemo, useState } from 'react'
import { Search, X } from 'lucide-react'
import { useCatalog } from '../state/catalog'
import { GameCard } from '../components/GameCard'
import { isBusy } from '../lib/installStatus'

type Filter = 'all' | 'installed'

/** Bỏ dấu tiếng Việt để tìm "sky" hay "nong trai" đều ra. */
const fold = (s: string): string =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/gi, 'd')
    .toLowerCase()

export default function Library(): React.JSX.Element {
  const { games, installs, loading } = useCatalog()
  const [filter, setFilter] = useState<Filter>('all')
  const [query, setQuery] = useState('')

  const isMine = (id: string): boolean => Boolean(installs[id]?.installedVersion) || isBusy(installs[id]?.status)
  const mineCount = games.filter((g) => isMine(g.id)).length

  const shown = useMemo(() => {
    const q = fold(query.trim())
    return games.filter(
      (g) =>
        (filter === 'all' || isMine(g.id)) &&
        (!q || fold(g.title).includes(q) || g.tags.some((t) => fold(t).includes(q)))
    )
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [games, installs, filter, query])

  return (
    <div className="px-8 py-6">
      <div className="mb-6 flex flex-wrap items-center gap-4">
        <h1 className="mr-auto font-display text-3xl font-bold">Thư viện</h1>
        <div className="flex rounded-lg bg-panel p-1 text-sm">
          <Tab active={filter === 'all'} onClick={() => setFilter('all')}>
            Tất cả <span className="text-muted">{games.length}</span>
          </Tab>
          <Tab active={filter === 'installed'} onClick={() => setFilter('installed')}>
            Đã cài <span className="text-muted">{mineCount}</span>
          </Tab>
        </div>
        <div className="relative w-64">
          <Search size={16} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Tìm game…"
            className="w-full rounded-lg border border-line bg-panel py-2 pr-8 pl-9 text-sm outline-none focus:border-brand"
          />
          {query && (
            <button
              aria-label="Xoá tìm kiếm"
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
      ) : shown.length === 0 ? (
        <div className="grid place-items-center rounded-xl border border-dashed border-line py-20 text-center text-muted">
          {query ? `Không có game nào khớp "${query}".` : filter === 'installed' ? 'Bạn chưa cài game nào.' : 'Chưa có game.'}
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
