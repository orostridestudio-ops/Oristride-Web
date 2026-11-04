import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Loader2, Plus } from 'lucide-react'
import { Banner } from '../components/Form'
import { errorText, supabase, type GameRow, type NewsRow } from '../lib/supabase'

type Filter = 'all' | 'published' | 'scheduled' | 'draft'

export function newsStatus(n: Pick<NewsRow, 'published' | 'published_at'>): { label: string; cls: string; key: Filter } {
  if (!n.published) return { label: 'Draft', cls: 'bg-white/10 text-muted', key: 'draft' }
  if (new Date(n.published_at) > new Date()) return { label: 'Scheduled', cls: 'bg-sky-500/15 text-sky-300', key: 'scheduled' }
  return { label: 'Published', cls: 'bg-green-500/15 text-green-300', key: 'published' }
}

export default function NewsList(): React.JSX.Element {
  const [rows, setRows] = useState<NewsRow[] | null>(null)
  const [games, setGames] = useState<Record<string, GameRow>>({})
  const [error, setError] = useState<string | null>(null)
  const [filter, setFilter] = useState<Filter>('all')

  useEffect(() => {
    void Promise.all([
      supabase.from('news').select('*').order('published_at', { ascending: false }),
      supabase.from('games').select('*')
    ]).then(([n, g]) => {
      if (n.error || g.error) setError(errorText(n.error ?? g.error))
      setRows((n.data as NewsRow[]) ?? [])
      setGames(Object.fromEntries(((g.data as GameRow[]) ?? []).map((x) => [x.id, x])))
    })
  }, [])

  const shown = (rows ?? []).filter((r) => filter === 'all' || newsStatus(r).key === filter)

  return (
    <div className="mx-auto max-w-5xl p-8">
      <div className="mb-6 flex items-center justify-between">
        <h1 className="font-display text-3xl font-bold">News</h1>
        <Link to="/news/new" className="flex items-center gap-2 rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-hover">
          <Plus size={16} /> New article
        </Link>
      </div>

      <div className="mb-4 flex gap-1">
        {(
          [
            ['all', 'All'],
            ['published', 'Published'],
            ['scheduled', 'Scheduled'],
            ['draft', 'Drafts']
          ] as const
        ).map(([k, label]) => (
          <button
            key={k}
            onClick={() => setFilter(k)}
            className={`rounded-lg px-3 py-1.5 text-sm ${filter === k ? 'bg-white/10 text-white' : 'text-muted hover:text-white'}`}
          >
            {label}
          </button>
        ))}
      </div>

      {error && <Banner kind="error">{error}</Banner>}
      {rows === null ? (
        <Loader2 className="animate-spin text-muted" />
      ) : shown.length === 0 ? (
        <p className="text-sm text-muted">No articles yet.</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {shown.map((n) => {
            const s = newsStatus(n)
            const game = n.game_id ? games[n.game_id] : undefined
            return (
              <li key={n.id}>
                <Link
                  to={`/news/${n.id}`}
                  className="flex items-center gap-4 rounded-xl border border-line bg-panel p-3 transition hover:border-white/20"
                >
                  <div className="aspect-video w-32 shrink-0 overflow-hidden rounded-lg bg-panel-2">
                    {n.image_url && <img src={n.image_url} alt="" className="size-full object-cover" />}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="mb-0.5 flex items-center gap-2 text-xs text-muted">
                      <span className={`rounded-full px-2 py-0.5 ${s.cls}`}>{s.label}</span>
                      {game ? (
                        <span className="font-semibold uppercase" style={{ color: game.accent }}>
                          {game.title}
                        </span>
                      ) : (
                        <span>Studio news</span>
                      )}
                      <span>{new Date(n.published_at).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' })}</span>
                    </div>
                    <div className="truncate font-semibold">{n.title}</div>
                    <div className="truncate text-sm text-muted">{n.summary || '—'}</div>
                  </div>
                </Link>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
