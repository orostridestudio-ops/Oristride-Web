import { Link } from 'react-router-dom'
import { useCatalog } from '../state/catalog'
import { GameArt } from '../components/GameArt'
import { formatBytes } from '../lib/format'
import { isBusy, statusLabel } from '../lib/installStatus'

const BADGE: Record<string, string> = {
  installed: 'bg-green-500/15 text-green-300',
  'update-available': 'bg-brand/20 text-brand',
  running: 'bg-sky-500/15 text-sky-300',
  error: 'bg-red-500/15 text-red-300'
}

export default function Library(): React.JSX.Element {
  const { games, installs } = useCatalog()

  return (
    <div className="p-6">
      <h1 className="mb-6 font-display text-3xl font-bold">Thư viện</h1>
      <div className="grid grid-cols-2 gap-5 lg:grid-cols-3 2xl:grid-cols-4">
        {games.map((g) => {
          const state = installs[g.id]
          const status = state?.status ?? 'not-installed'
          const busy = isBusy(status)
          return (
            <Link
              key={g.id}
              to={`/games/${g.id}`}
              className="overflow-hidden rounded-xl border border-line bg-panel transition hover:-translate-y-1 hover:border-white/20"
            >
              <GameArt game={g} variant="cover" className="aspect-video w-full" />
              {busy && (
                <div className="h-1 bg-white/10">
                  <div className="h-full bg-brand" style={{ width: `${Math.floor((state?.progress ?? 0) * 100)}%` }} />
                </div>
              )}
              <div className="flex items-center justify-between gap-3 p-4">
                <div className="min-w-0">
                  <div className="truncate font-semibold">{g.title}</div>
                  <div className="text-xs text-muted">
                    {(() => {
                      const v = state?.installedVersion ?? g.latestVersion
                      const size = state?.installedSize ?? g.sizeBytes
                      if (!v) return 'Sắp ra mắt'
                      return `v${v}${size ? ` · ${formatBytes(size)}` : ''}`
                    })()}
                  </div>
                </div>
                <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs ${BADGE[status] ?? 'bg-white/5 text-muted'}`}>
                  {statusLabel(state)}
                  {busy && status !== 'paused' ? ` ${Math.floor((state?.progress ?? 0) * 100)}%` : ''}
                </span>
              </div>
            </Link>
          )
        })}
      </div>
    </div>
  )
}
