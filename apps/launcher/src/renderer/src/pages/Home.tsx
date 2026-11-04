import { Link } from 'react-router-dom'
import { useCatalog } from '../state/catalog'
import { GameArt } from '../components/GameArt'
import { PlayButton } from '../components/PlayButton'
import { NewsList } from '../components/NewsList'

export default function Home(): React.JSX.Element {
  const { games, news, installs, loading } = useCatalog()
  if (loading) return <div className="p-8 text-muted">Đang tải…</div>

  const featured = games.find((g) => g.featured) ?? games[0]
  if (!featured) return <div className="p-8 text-muted">Chưa có game nào.</div>

  return (
    <div className="flex flex-col gap-8 p-6">
      {/* Banner game nổi bật */}
      <section className="relative h-[420px] overflow-hidden rounded-2xl border border-line">
        <GameArt game={featured} variant="banner" className="absolute inset-0 size-full" />
        <div className="absolute inset-0 bg-gradient-to-t from-bg via-bg/40 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-6 p-8">
          <div className="max-w-xl">
            <span className="mb-2 inline-block rounded-full bg-white/10 px-3 py-1 text-xs font-semibold tracking-wider uppercase backdrop-blur">
              Nổi bật
            </span>
            <h1 className="font-display text-5xl font-black tracking-tight">{featured.title}</h1>
            <p className="mt-2 text-lg text-white/80">{featured.tagline}</p>
          </div>
          <PlayButton gameId={featured.id} state={installs[featured.id]} />
        </div>
      </section>

      <div className="grid grid-cols-1 gap-8 xl:grid-cols-[1fr_360px]">
        <section>
          <SectionTitle title="Game của studio" link="/library" />
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-3">
            {games.map((g) => (
              <Link
                key={g.id}
                to={`/games/${g.id}`}
                className="group overflow-hidden rounded-xl border border-line bg-panel transition hover:-translate-y-1 hover:border-white/20"
              >
                <GameArt game={g} variant="cover" className="aspect-[3/4] w-full" />
                <div className="p-3">
                  <div className="font-semibold">{g.title}</div>
                  <div className="text-xs text-muted">{g.tags.join(' · ')}</div>
                </div>
              </Link>
            ))}
          </div>
        </section>
        <section>
          <SectionTitle title="Tin tức mới" link="/news" />
          <NewsList news={news.slice(0, 4)} games={games} compact />
        </section>
      </div>
    </div>
  )
}

function SectionTitle({ title, link }: { title: string; link: string }): React.JSX.Element {
  return (
    <div className="mb-4 flex items-center justify-between">
      <h2 className="font-display text-xl font-bold">{title}</h2>
      <Link to={link} className="text-sm text-muted hover:text-white">
        Xem tất cả
      </Link>
    </div>
  )
}
