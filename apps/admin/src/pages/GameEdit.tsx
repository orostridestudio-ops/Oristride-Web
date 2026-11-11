import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, Loader2, Trash2, UploadCloud } from 'lucide-react'
import { Banner, Field, inputClass, Toggle } from '../components/Form'
import { ImageField } from '../components/ImageField'
import { ScreenshotsField } from '../components/ScreenshotsField'
import { errorText, minorUnits, supabase, type GameRow } from '../lib/supabase'
import { deleteGamePermanently } from '../lib/deleteGame'
import { fmtBytes } from '../lib/releases'

const ID_RE = /^[a-z0-9][a-z0-9-]{1,48}$/

const EMPTY: GameRow = {
  id: '',
  title: '',
  tagline: '',
  description: '',
  developer: 'Orostride Studio',
  accent: '#ff5a36',
  cover_url: null,
  banner_url: null,
  tags: [],
  featured: false,
  sort_order: 100,
  published: false,
  is_free: true,
  price_cents: 0,
  currency: 'USD',
  screenshots: [],
  release_date: null,
  requirements: ''
}

const CURRENCIES = ['USD', 'EUR', 'VND']

/** "Sky Raiders 2" → "sky-raiders-2" */
function slugify(title: string): string {
  return title
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/gi, 'd')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 49)
}

export default function GameEdit(): React.JSX.Element {
  const { id } = useParams()
  const isNew = !id
  const navigate = useNavigate()
  const [g, setG] = useState<GameRow | null>(isNew ? EMPTY : null)
  const [idTouched, setIdTouched] = useState(false)
  const [tagsText, setTagsText] = useState('')
  const [priceText, setPriceText] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState<string | null>(null)
  const [confirmDelete, setConfirmDelete] = useState('')
  const [deleting, setDeleting] = useState(false)

  useEffect(() => {
    if (isNew) return
    void supabase
      .from('games')
      .select('*')
      .eq('id', id)
      .single()
      .then(({ data, error: err }) => {
        if (err) setError(errorText(err))
        else {
          const row = { ...EMPTY, ...(data as GameRow) }
          setG(row)
          setTagsText(row.tags.join(', '))
          setPriceText(row.price_cents ? String(row.price_cents / minorUnits(row.currency)) : '')
        }
      })
  }, [id, isNew])

  if (!g)
    return <div className="p-8">{error ? <Banner kind="error">{error}</Banner> : <Loader2 className="animate-spin text-muted" />}</div>

  const set = <K extends keyof GameRow>(k: K, v: GameRow[K]): void => {
    setG({ ...g, [k]: v })
    setSaved(null)
  }

  const removeGame = async (): Promise<void> => {
    if (!window.confirm(`Permanently delete ${g.title}? Builds, news and ownership will be gone. This cannot be undone.`)) return
    setDeleting(true)
    setError(null)
    try {
      const r = await deleteGamePermanently(g)
      const freed = r.cleanup?.freedBytes ? ` Freed ${fmtBytes(r.cleanup.freedBytes)} on the CDN.` : ''
      const img = r.imageError ? ` Some images could not be removed: ${r.imageError}` : ''
      navigate('/games', { replace: true, state: { notice: `Deleted ${g.title}.${freed}${img}` } })
    } catch (err) {
      setError((err as Error).message)
      setDeleting(false)
    }
  }

  const save = async (): Promise<void> => {
    setError(null)
    if (!g.title.trim()) return setError('The game needs a title.')
    if (!ID_RE.test(g.id)) return setError('Game id may only contain lowercase letters, numbers and dashes (2–49 characters).')
    if (!/^#[0-9a-fA-F]{6}$/.test(g.accent)) return setError('Accent color must look like #rrggbb.')
    const price = Number(priceText.replace(/,/g, ''))
    if (!g.is_free && !(price > 0)) return setError('Enter a price greater than 0, or mark the game as free to play.')
    setSaving(true)
    const row: GameRow = {
      ...g,
      price_cents: g.is_free ? 0 : Math.round(price * minorUnits(g.currency)),
      title: g.title.trim(),
      tagline: g.tagline.trim(),
      tags: tagsText
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean)
    }
    delete row.updated_at
    const res = isNew ? await supabase.from('games').insert(row) : await supabase.from('games').update(row).eq('id', id)
    setSaving(false)
    if (res.error) return setError(errorText(res.error))
    setG(row)
    setSaved('Saved. The launcher will pick this up within a few minutes.')
    if (isNew) navigate(`/games/${row.id}`, { replace: true })
  }

  return (
    <div className="mx-auto max-w-5xl p-8">
      <div className="mb-6 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Link to="/games" className="rounded-lg p-2 text-muted hover:bg-white/5 hover:text-white">
            <ArrowLeft size={18} />
          </Link>
          <h1 className="font-display text-2xl font-bold">{isNew ? 'New game' : g.title}</h1>
        </div>
        <div className="flex items-center gap-2">
          {!isNew && (
            <Link
              to={`/games/${id}/releases`}
              className="flex items-center gap-2 rounded-lg bg-white/10 px-4 py-2 text-sm font-semibold hover:bg-white/15"
            >
              <UploadCloud size={14} /> Builds & releases
            </Link>
          )}
          <button
            disabled={saving}
            onClick={() => void save()}
            className="flex items-center gap-2 rounded-lg bg-brand px-5 py-2 text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-50"
          >
            {saving && <Loader2 size={14} className="animate-spin" />} Save
          </button>
        </div>
      </div>

      <div className="mb-4 flex flex-col gap-2">
        {error && <Banner kind="error">{error}</Banner>}
        {saved && <Banner kind="ok">{saved}</Banner>}
      </div>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[1fr_320px]">
        <div className="flex flex-col gap-4">
          <Field label="Title">
            <input
              value={g.title}
              onChange={(e) => {
                const title = e.target.value
                setG({
                  ...g,
                  title,
                  id: isNew && !idTouched ? slugify(title) : g.id
                })
              }}
              className={inputClass}
            />
          </Field>
          <Field
            label="Game id"
            hint={
              isNew ? (
                <>
                  Can't be changed later. Use exactly this id when publishing builds:{' '}
                  <code className="text-gold">--game {g.id || 'game-id'}</code>
                </>
              ) : (
                "The game id can't be changed."
              )
            }
          >
            <input
              value={g.id}
              disabled={!isNew}
              onChange={(e) => {
                setIdTouched(true)
                set('id', e.target.value.toLowerCase())
              }}
              className={`${inputClass} font-mono`}
            />
          </Field>
          <Field label="Tagline">
            <input value={g.tagline} onChange={(e) => set('tagline', e.target.value)} maxLength={120} className={inputClass} />
          </Field>
          <Field label="Description">
            <textarea value={g.description} onChange={(e) => set('description', e.target.value)} rows={6} className={inputClass} />
          </Field>
          <ScreenshotsField value={g.screenshots} onChange={(v) => set('screenshots', v)} folder={`games/${g.id || 'new'}/screenshots`} />
          <div className="grid grid-cols-[200px_1fr] gap-4">
            <Field label="Release date" hint="Leave empty if not announced. A future date shows “Coming soon”.">
              <input
                type="date"
                value={g.release_date ?? ''}
                onChange={(e) => set('release_date', e.target.value || null)}
                className={`${inputClass} [color-scheme:dark]`}
              />
            </Field>
            <Field label="System requirements" hint="One item per line, e.g. “Memory: 8 GB RAM”.">
              <textarea
                value={g.requirements}
                onChange={(e) => set('requirements', e.target.value)}
                rows={5}
                placeholder={
                  'OS: Windows 10 64-bit\nProcessor: Intel Core i5\nMemory: 8 GB RAM\nGraphics: GTX 960\nStorage: 2 GB available space'
                }
                className={`${inputClass} font-mono text-xs`}
              />
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Developer">
              <input value={g.developer} onChange={(e) => set('developer', e.target.value)} className={inputClass} />
            </Field>
            <Field label="Genres" hint="Comma separated.">
              <input value={tagsText} onChange={(e) => setTagsText(e.target.value)} placeholder="Action, Arcade" className={inputClass} />
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Accent color" hint="Used when there is no image.">
              <div className="flex gap-2">
                <input
                  type="color"
                  value={g.accent}
                  onChange={(e) => set('accent', e.target.value)}
                  className="h-9 w-12 cursor-pointer rounded border border-line bg-bg"
                />
                <input value={g.accent} onChange={(e) => set('accent', e.target.value)} className={`${inputClass} font-mono`} />
              </div>
            </Field>
            <Field label="Sort order" hint="Lower numbers come first.">
              <input
                type="number"
                value={g.sort_order}
                onChange={(e) => set('sort_order', Number(e.target.value) || 0)}
                className={inputClass}
              />
            </Field>
          </div>
          <div className="flex flex-col gap-3 rounded-xl border border-line bg-panel p-4">
            <Toggle
              label="Visible in the launcher"
              hint="Turn off to hide the game (e.g. before launch). Players who installed it keep it."
              checked={g.published}
              onChange={(v) => set('published', v)}
            />
            <Toggle
              label="Featured"
              hint="Shown in the big banner on the Store page."
              checked={g.featured}
              onChange={(v) => set('featured', v)}
            />
          </div>
          <div className="flex flex-col gap-3 rounded-xl border border-line bg-panel p-4">
            <Toggle
              label="Free to play"
              hint="Players click Get to add it to their library. Turn off to set a price (purchases are coming soon)."
              checked={g.is_free}
              onChange={(v) => set('is_free', v)}
            />
            {!g.is_free && (
              <div className="grid grid-cols-[1fr_120px] gap-3 pl-12">
                <Field label="Price">
                  <input
                    inputMode="decimal"
                    value={priceText}
                    onChange={(e) => setPriceText(e.target.value)}
                    placeholder={g.currency === 'VND' ? '99000' : '9.99'}
                    className={inputClass}
                  />
                </Field>
                <Field label="Currency">
                  <select value={g.currency} onChange={(e) => set('currency', e.target.value)} className={inputClass}>
                    {CURRENCIES.map((c) => (
                      <option key={c}>{c}</option>
                    ))}
                  </select>
                </Field>
              </div>
            )}
          </div>
        </div>

        <aside className="flex flex-col gap-5">
          <ImageField
            label="Banner (ngang)"
            hint="16:9, 1920×1080 recommended."
            value={g.banner_url}
            onChange={(v) => set('banner_url', v)}
            folder={`games/${g.id || 'new'}`}
            aspect="16/9"
          />
          <ImageField
            label="Cover (portrait)"
            hint="3:4, 600×800 recommended."
            value={g.cover_url}
            onChange={(v) => set('cover_url', v)}
            folder={`games/${g.id || 'new'}`}
            aspect="3/4"
          />
          <ImageField
            label="Icon (square)"
            hint="1:1, 512×512 recommended. Shown small in the launcher's sidebar, so keep it simple: no text. Without it the launcher uses the top of the cover."
            value={g.icon_url ?? null}
            onChange={(v) => set('icon_url', v)}
            folder={`games/${g.id || 'new'}`}
            aspect="1/1"
          />
        </aside>
      </div>

      {!isNew && (
        <section className="mt-12 rounded-xl border border-red-500/30 p-5">
          <h2 className="mb-1 font-semibold text-red-300">Delete game permanently</h2>
          <p className="mb-4 text-sm text-muted">
            For demo and test games. Deletes all builds on the CDN, this game page and its images, its news posts, and the list of players
            who own it. <b className="text-white">This cannot be undone.</b> To only take a real game down, use <i>Delete all builds</i> on
            the Builds &amp; releases page instead (keeps who owns it).
          </p>
          <div className="flex items-center gap-2">
            <input
              value={confirmDelete}
              onChange={(e) => setConfirmDelete(e.target.value)}
              placeholder={`Type ${id} to confirm`}
              className={`${inputClass} max-w-xs`}
            />
            <button
              disabled={confirmDelete !== id || deleting}
              onClick={() => void removeGame()}
              className="flex items-center gap-2 rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-500 disabled:opacity-40"
            >
              {deleting ? <Loader2 size={14} className="animate-spin" /> : <Trash2 size={14} />} Delete game
            </button>
          </div>
        </section>
      )}
    </div>
  )
}
