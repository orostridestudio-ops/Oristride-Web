import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { Loader2, Plus, Star } from 'lucide-react'
import { Banner } from '../components/Form'
import { errorText, supabase, type GameRow } from '../lib/supabase'

export default function GamesList(): React.JSX.Element {
  const [rows, setRows] = useState<GameRow[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const notice = (useLocation().state as { notice?: string } | null)?.notice

  useEffect(() => {
    void supabase
      .from('games')
      .select('*')
      .order('sort_order')
      .order('title')
      .then(({ data, error: err }) => {
        if (err) setError(errorText(err))
        setRows((data as GameRow[]) ?? [])
      })
  }, [])

  return (
    <div className="mx-auto max-w-5xl p-8">
      <div className="mb-6 flex items-center justify-between">
        <h1 className="font-display text-3xl font-bold">Games</h1>
        <Link
          to="/games/new"
          className="flex items-center gap-2 rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-hover"
        >
          <Plus size={16} /> New game
        </Link>
      </div>
      <p className="mb-4 text-sm text-muted">
        Edit what players see in the Store. Open a game and use <b className="text-white">Builds &amp; releases</b> to upload a new build.
      </p>
      {error && <Banner kind="error">{error}</Banner>}
      {notice && (
        <div className="mb-4">
          <Banner kind="ok">{notice}</Banner>
        </div>
      )}
      {rows === null ? (
        <Loader2 className="animate-spin text-muted" />
      ) : (
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-3">
          {rows.map((g) => (
            <Link
              key={g.id}
              to={`/games/${g.id}`}
              className="overflow-hidden rounded-xl border border-line bg-panel transition hover:-translate-y-0.5 hover:border-white/20"
            >
              <div
                className="relative aspect-video"
                style={{ background: g.banner_url ? undefined : `linear-gradient(160deg, ${g.accent}aa, #0d1017)` }}
              >
                {g.banner_url && <img src={g.banner_url} alt="" className="size-full object-cover" />}
                <div className="absolute top-2 left-2 flex gap-1">
                  {!g.published && <span className="rounded-full bg-black/70 px-2 py-0.5 text-xs">Hidden</span>}
                  {g.featured && (
                    <span className="flex items-center gap-1 rounded-full bg-black/70 px-2 py-0.5 text-xs text-gold">
                      <Star size={11} fill="currentColor" /> Featured
                    </span>
                  )}
                </div>
              </div>
              <div className="p-3">
                <div className="font-semibold">{g.title}</div>
                <div className="text-xs text-muted">
                  {g.id} · order {g.sort_order}
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}
