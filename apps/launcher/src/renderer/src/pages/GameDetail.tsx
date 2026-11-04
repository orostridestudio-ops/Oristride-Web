import { Link, useParams } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { useCatalog } from '../state/catalog'
import { GameArt } from '../components/GameArt'
import { PlayButton } from '../components/PlayButton'
import { NewsList } from '../components/NewsList'
import { formatBytes } from '../lib/format'

export default function GameDetail(): React.JSX.Element {
  const { id } = useParams()
  const { games, news, installs, loading } = useCatalog()
  const game = games.find((g) => g.id === id)

  if (loading) return <div className="p-8 text-muted">Đang tải…</div>
  if (!game) return <div className="p-8 text-muted">Không tìm thấy game.</div>

  const install = installs[game.id]

  return (
    <div>
      <section className="relative h-[460px]">
        <GameArt game={game} variant="banner" className="absolute inset-0 size-full" />
        <div className="absolute inset-0 bg-gradient-to-t from-bg via-bg/50 to-transparent" />
        <Link
          to="/library"
          className="absolute top-5 left-6 inline-flex items-center gap-2 rounded-lg bg-black/30 px-3 py-1.5 text-sm backdrop-blur hover:bg-black/50"
        >
          <ArrowLeft size={16} /> Thư viện
        </Link>
        <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-6 px-8 pb-8">
          <div className="max-w-2xl">
            <h1 className="font-display text-6xl font-black tracking-tight">{game.title}</h1>
            <p className="mt-2 text-lg text-white/80">{game.tagline}</p>
          </div>
          <PlayButton state={install} />
        </div>
      </section>

      <div className="grid grid-cols-1 gap-8 px-8 pb-10 xl:grid-cols-[1fr_340px]">
        <section>
          <h2 className="mb-3 font-display text-xl font-bold">Giới thiệu</h2>
          <p className="leading-relaxed text-white/80">{game.description}</p>
          <h2 className="mt-8 mb-3 font-display text-xl font-bold">Tin tức</h2>
          <NewsList news={news.filter((n) => n.gameId === game.id)} games={games} />
        </section>
        <aside className="h-fit rounded-xl border border-line bg-panel p-5 text-sm">
          <Info label="Nhà phát triển" value={game.developer} />
          <Info label="Phiên bản mới nhất" value={`v${game.latestVersion}`} />
          <Info label="Phiên bản đã cài" value={install?.installedVersion ? `v${install.installedVersion}` : '—'} />
          <Info label="Dung lượng" value={formatBytes(game.sizeBytes)} />
          <Info label="Thể loại" value={game.tags.join(', ')} />
        </aside>
      </div>
    </div>
  )
}

function Info({ label, value }: { label: string; value: string }): React.JSX.Element {
  return (
    <div className="flex justify-between gap-4 border-b border-line py-2.5 last:border-0">
      <span className="text-muted">{label}</span>
      <span className="text-right font-medium">{value}</span>
    </div>
  )
}
