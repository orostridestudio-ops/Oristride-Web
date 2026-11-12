import { FadeImage } from '../components/FadeImage'
import { useMemo } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, ExternalLink } from 'lucide-react'
import { useCatalog } from '../state/catalog'
import { formatDate } from '../lib/format'
import { sanitizeArticle } from '../lib/article'
import { NewsList, newsImage } from '../components/NewsList'

export default function NewsArticle(): React.JSX.Element {
  const { id } = useParams()
  const navigate = useNavigate()
  const { news, games, loading } = useCatalog()
  const item = news.find((n) => n.id === id)
  const html = useMemo(() => sanitizeArticle(item?.bodyHtml ?? ''), [item?.bodyHtml])

  if (loading) return <div className="p-8 text-muted">Loading…</div>
  if (!item) return <div className="p-8 text-muted">Article not found.</div>

  const game = item.gameId ? games.find((g) => g.id === item.gameId) : undefined
  const more = news.filter((n) => n.id !== item.id && (!item.gameId || n.gameId === item.gameId)).slice(0, 3)

  return (
    <div className="pb-12">
      <div className="relative">
        {newsImage(item, game) ? (
          <FadeImage src={newsImage(item, game)!} alt="" className="aspect-[21/8] max-h-[420px] w-full object-cover" draggable={false} />
        ) : (
          <div
            className="h-40 w-full"
            style={{ background: `linear-gradient(160deg, ${game?.accent ?? '#d64535'}55, transparent)` }}
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-bg via-bg/20 to-transparent" />
        <button
          onClick={() => navigate(-1)}
          className="absolute top-5 left-8 inline-flex items-center gap-2 rounded-lg bg-black/40 px-3 py-1.5 text-sm backdrop-blur hover:bg-black/60"
        >
          <ArrowLeft size={16} /> Back
        </button>
      </div>

      <article className="relative mx-auto -mt-20 max-w-3xl px-6">
        <div className="mb-3 flex items-center gap-2 text-sm text-muted">
          {game && (
            <Link to={`/games/${game.id}`} className="font-semibold uppercase hover:underline" style={{ color: game.accent }}>
              {game.title}
            </Link>
          )}
          <span>{formatDate(item.publishedAt)}</span>
        </div>
        <h1 className="mb-4 font-display text-4xl leading-tight font-black">{item.title}</h1>
        {item.summary && <p className="mb-8 text-lg leading-relaxed text-fg/70">{item.summary}</p>}

        {html ? (
          <div
            className="prose prose-invert prose-lg max-w-none prose-headings:font-display prose-a:text-brand prose-img:rounded-xl"
            dangerouslySetInnerHTML={{ __html: html }}
          />
        ) : null}

        {item.url && (
          <a
            href={item.url}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-8 inline-flex items-center gap-2 rounded-lg bg-fg/10 px-4 py-2 text-sm hover:bg-fg/20"
          >
            Read the full post <ExternalLink size={14} />
          </a>
        )}

        {more.length > 0 && (
          <section className="mt-14 border-t border-line pt-8">
            <h2 className="mb-4 font-display text-xl font-bold">More news</h2>
            <NewsList news={more} games={games} />
          </section>
        )}
      </article>
    </div>
  )
}
