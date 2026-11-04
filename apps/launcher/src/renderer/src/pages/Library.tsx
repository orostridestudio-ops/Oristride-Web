import { Link } from 'react-router-dom'
import { useCatalog } from '../state/catalog'
import { GameArt } from '../components/GameArt'
import { formatBytes } from '../lib/format'

const STATUS_LABEL: Record<string, string> = {
  'not-installed': 'Chưa cài',
  downloading: 'Đang tải',
  paused: 'Tạm dừng',
  verifying: 'Đang kiểm tra',
  installed: 'Đã cài',
  'update-available': 'Có cập nhật',
  error: 'Lỗi'
}

export default function Library(): React.JSX.Element {
  const { games, installs } = useCatalog()

  return (
    <div className="p-6">
      <h1 className="mb-6 font-display text-3xl font-bold">Thư viện</h1>
      <div className="grid grid-cols-2 gap-5 lg:grid-cols-3 2xl:grid-cols-4">
        {games.map((g) => {
          const status = installs[g.id]?.status ?? 'not-installed'
          return (
            <Link
              key={g.id}
              to={`/games/${g.id}`}
              className="overflow-hidden rounded-xl border border-line bg-panel transition hover:-translate-y-1 hover:border-white/20"
            >
              <GameArt game={g} variant="cover" className="aspect-video w-full" />
              <div className="flex items-center justify-between p-4">
                <div>
                  <div className="font-semibold">{g.title}</div>
                  <div className="text-xs text-muted">
                    v{g.latestVersion} · {formatBytes(g.sizeBytes)}
                  </div>
                </div>
                <span className="rounded-full bg-white/5 px-2.5 py-1 text-xs text-muted">
                  {STATUS_LABEL[status]}
                </span>
              </div>
            </Link>
          )
        })}
      </div>
    </div>
  )
}
