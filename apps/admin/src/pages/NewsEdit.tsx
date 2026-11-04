import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, Eye, Loader2, PenLine, Trash2 } from 'lucide-react'
import { Banner, Field, inputClass, toLocalInput } from '../components/Form'
import { ImageField } from '../components/ImageField'
import { RichEditor } from '../components/RichEditor'
import { sanitizeArticle } from '../lib/article'
import { errorText, supabase, type GameRow, type NewsRow } from '../lib/supabase'
import { newsStatus } from './NewsList'

type Draft = Omit<NewsRow, 'id' | 'updated_at'>

const EMPTY: Draft = {
  game_id: null,
  title: '',
  summary: '',
  body_html: '',
  image_url: null,
  url: null,
  published: false,
  published_at: new Date().toISOString()
}

export default function NewsEdit(): React.JSX.Element {
  const { id } = useParams()
  const isNew = !id
  const navigate = useNavigate()
  const [draft, setDraft] = useState<Draft | null>(isNew ? EMPTY : null)
  const [games, setGames] = useState<GameRow[]>([])
  const [tab, setTab] = useState<'write' | 'preview'>('write')
  const [saving, setSaving] = useState(false)
  const [dirty, setDirty] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState<string | null>(null)

  useEffect(() => {
    void supabase
      .from('games')
      .select('*')
      .order('sort_order')
      .then(({ data }) => setGames((data as GameRow[]) ?? []))
    if (!isNew) {
      void supabase
        .from('news')
        .select('*')
        .eq('id', id)
        .single()
        .then(({ data, error: err }) => {
          if (err) setError(errorText(err))
          else setDraft(data as NewsRow)
        })
    }
  }, [id, isNew])

  // Cảnh báo khi đóng tab lúc còn thay đổi chưa lưu.
  useEffect(() => {
    if (!dirty) return
    const h = (e: BeforeUnloadEvent): void => e.preventDefault()
    window.addEventListener('beforeunload', h)
    return () => window.removeEventListener('beforeunload', h)
  }, [dirty])

  if (!draft) {
    return <div className="p-8">{error ? <Banner kind="error">{error}</Banner> : <Loader2 className="animate-spin text-muted" />}</div>
  }

  const set = <K extends keyof Draft>(k: K, v: Draft[K]): void => {
    setDraft({ ...draft, [k]: v })
    setDirty(true)
    setSaved(null)
  }

  const save = async (publish: boolean): Promise<void> => {
    if (!draft.title.trim()) {
      setError('The article needs a title.')
      return
    }
    setSaving(true)
    setError(null)
    const row = { ...draft, title: draft.title.trim(), summary: draft.summary.trim(), published: publish }
    const res = isNew
      ? await supabase.from('news').insert(row).select('id').single()
      : await supabase.from('news').update(row).eq('id', id).select('id').single()
    setSaving(false)
    if (res.error) {
      setError(errorText(res.error))
      return
    }
    setDraft(row)
    setDirty(false)
    const s = newsStatus(row)
    setSaved(publish ? (s.key === 'scheduled' ? 'Scheduled.' : 'Published! It will show up in the launcher within a few minutes.') : 'Draft saved.')
    if (isNew) navigate(`/news/${(res.data as { id: string }).id}`, { replace: true })
  }

  const remove = async (): Promise<void> => {
    if (!window.confirm(`Delete "${draft.title}"? This can't be undone.`)) return
    const { error: err } = await supabase.from('news').delete().eq('id', id)
    if (err) setError(errorText(err))
    else navigate('/news')
  }

  const status = newsStatus(draft)
  const game = games.find((g) => g.id === draft.game_id)

  return (
    <div className="mx-auto max-w-6xl p-8">
      <div className="mb-6 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Link to="/news" className="rounded-lg p-2 text-muted hover:bg-white/5 hover:text-white">
            <ArrowLeft size={18} />
          </Link>
          <h1 className="font-display text-2xl font-bold">{isNew ? 'New article' : 'Edit article'}</h1>
          {!isNew && <span className={`rounded-full px-2 py-0.5 text-xs ${status.cls}`}>{status.label}</span>}
          {dirty && <span className="text-xs text-gold">● Unsaved changes</span>}
        </div>
        <div className="flex items-center gap-2">
          {!isNew && (
            <button onClick={() => void remove()} title="Delete article" className="rounded-lg p-2 text-red-300 hover:bg-red-500/15">
              <Trash2 size={18} />
            </button>
          )}
          <button
            disabled={saving}
            onClick={() => void save(false)}
            className="rounded-lg bg-white/10 px-4 py-2 text-sm font-semibold hover:bg-white/20 disabled:opacity-50"
          >
            {draft.published ? 'Unpublish (back to draft)' : 'Save draft'}
          </button>
          <button
            disabled={saving}
            onClick={() => void save(true)}
            className="flex items-center gap-2 rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-50"
          >
            {saving && <Loader2 size={14} className="animate-spin" />}
            {draft.published ? 'Update' : new Date(draft.published_at) > new Date() ? 'Schedule' : 'Publish'}
          </button>
        </div>
      </div>

      <div className="mb-4 flex flex-col gap-2">
        {error && <Banner kind="error">{error}</Banner>}
        {saved && <Banner kind="ok">{saved}</Banner>}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_300px]">
        <div className="flex min-w-0 flex-col gap-4">
          <input
            value={draft.title}
            onChange={(e) => set('title', e.target.value)}
            placeholder="Article title"
            maxLength={150}
            className="w-full rounded-xl border border-line bg-panel px-5 py-4 font-display text-2xl font-bold outline-none focus:border-brand"
          />
          <Field label="Summary" hint={`${draft.summary.length}/300 — shown in the launcher's news list.`}>
            <textarea
              value={draft.summary}
              onChange={(e) => set('summary', e.target.value.slice(0, 300))}
              rows={2}
              placeholder="One or two sentences about the article"
              className={inputClass}
            />
          </Field>

          <div className="flex gap-1">
            <button
              onClick={() => setTab('write')}
              className={`flex items-center gap-2 rounded-lg px-3 py-1.5 text-sm ${tab === 'write' ? 'bg-white/10' : 'text-muted hover:text-white'}`}
            >
              <PenLine size={14} /> Write
            </button>
            <button
              onClick={() => setTab('preview')}
              className={`flex items-center gap-2 rounded-lg px-3 py-1.5 text-sm ${tab === 'preview' ? 'bg-white/10' : 'text-muted hover:text-white'}`}
            >
              <Eye size={14} /> Preview as in the launcher
            </button>
          </div>

          <div className={tab === 'write' ? '' : 'hidden'}>
            <RichEditor value={draft.body_html} onChange={(html) => set('body_html', html)} onError={setError} />
          </div>
          {tab === 'preview' && (
            <article className="overflow-hidden rounded-xl border border-line bg-bg">
              {draft.image_url && <img src={draft.image_url} alt="" className="aspect-[21/9] w-full object-cover" />}
              <div className="px-8 py-6">
                <div className="mb-2 flex items-center gap-2 text-xs text-muted">
                  {game && (
                    <span className="font-semibold uppercase" style={{ color: game.accent }}>
                      {game.title}
                    </span>
                  )}
                  {new Date(draft.published_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                </div>
                <h1 className="mb-3 font-display text-3xl font-black">{draft.title || 'Article title'}</h1>
                {draft.summary && <p className="mb-6 text-lg text-white/70">{draft.summary}</p>}
                <div
                  className="prose prose-invert max-w-none"
                  dangerouslySetInnerHTML={{ __html: sanitizeArticle(draft.body_html) }}
                />
              </div>
            </article>
          )}
        </div>

        <aside className="flex flex-col gap-5">
          <ImageField
            label="Cover image"
            hint="1920×820 or 16:9 recommended, under 1 MB."
            value={draft.image_url}
            onChange={(v) => set('image_url', v)}
            folder="news"
            aspect="16/9"
          />
          <Field label="Game">
            <select value={draft.game_id ?? ''} onChange={(e) => set('game_id', e.target.value || null)} className={inputClass}>
              <option value="">— Studio news (no game) —</option>
              {games.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.title}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Publish date" hint="Pick a future time to schedule: the article appears at that time.">
            <input
              type="datetime-local"
              value={toLocalInput(draft.published_at)}
              onChange={(e) => e.target.value && set('published_at', new Date(e.target.value).toISOString())}
              className={`${inputClass} [color-scheme:dark]`}
            />
          </Field>
          <Field label="External link (optional)" hint="e.g. the original post on your website or social media.">
            <input
              value={draft.url ?? ''}
              onChange={(e) => set('url', e.target.value.trim() || null)}
              placeholder="https://"
              className={inputClass}
            />
          </Field>
        </aside>
      </div>
    </div>
  )
}
