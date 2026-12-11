import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, Loader2, Trash2 } from 'lucide-react'
import { Banner, Field, inputClass, Toggle } from '../components/Form'
import { ImageField } from '../components/ImageField'
import { ScreenshotsField } from '../components/ScreenshotsField'
import { getGame, saveGame, type GameDraft } from '../lib/content'
import { deleteGamePermanently } from '../lib/deleteGame'

const ID_RE = /^[a-z0-9][a-z0-9-]{1,48}$/

const EMPTY: GameDraft = {
  id: '',
  title: '',
  tagline: '',
  description: '',
  developer: 'Orostride Studio',
  accent: '#ff5a36',
  cover_url: null,
  banner_url: null,
  icon_url: null,
  tags: [],
  featured: false,
  sort_order: 100,
  published: false,
  screenshots: [],
  release_date: null,
  requirements: '',
  link_url: null,
  link_label: ''
}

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
  const [g, setG] = useState<GameDraft | null>(isNew ? EMPTY : null)
  const [idTouched, setIdTouched] = useState(false)
  const [tagsText, setTagsText] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState<string | null>(null)
  const [confirmDelete, setConfirmDelete] = useState('')
  const [deleting, setDeleting] = useState(false)

  useEffect(() => {
    if (isNew) return
    getGame(id)
      .then((data) => {
        const row = { ...EMPTY, ...data }
        setG(row)
        setTagsText(row.tags.join(', '))
      })
      .catch((err: Error) => setError(err.message))
  }, [id, isNew])

  if (!g)
    return <div className="p-8">{error ? <Banner kind="error">{error}</Banner> : <Loader2 className="animate-spin text-muted" />}</div>

  const set = <K extends keyof GameDraft>(k: K, v: GameDraft[K]): void => {
    setG({ ...g, [k]: v })
    setSaved(null)
  }

  const removeGame = async (): Promise<void> => {
    if (!window.confirm(`Permanently delete ${g.title}? Its news posts and images will be gone. This cannot be undone.`)) return
    setDeleting(true)
    setError(null)
    try {
      const r = await deleteGamePermanently(g)
      const img = r.imageError ? ` Some images could not be removed: ${r.imageError}` : ''
      navigate('/games', { replace: true, state: { notice: `Deleted ${g.title}.${img}` } })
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
    if (g.link_url && !/^https:\/\/\S+$/i.test(g.link_url.trim())) return setError('Game link must start with https://')
    setSaving(true)
    const row: GameDraft = {
      ...g,
      title: g.title.trim(),
      tagline: g.tagline.trim(),
      tags: tagsText
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean)
    }
    try {
      setG(await saveGame(row))
      setSaved('Saved. orostride.com shows it within about a minute.')
    } catch (err) {
      return setError((err as Error).message)
    } finally {
      setSaving(false)
    }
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
          <div className="grid grid-cols-[1fr_220px] gap-4">
            <Field label="Game link" hint="Where people play or get the game (itch.io, Steam…). Leave empty to show info only.">
              <input
                value={g.link_url ?? ''}
                onChange={(e) => set('link_url', e.target.value.trim() || null)}
                placeholder="https://orostride.itch.io/…"
                className={inputClass}
              />
            </Field>
            <Field label="Button text" hint="Default: “Get the game”.">
              <input
                value={g.link_label ?? ''}
                onChange={(e) => set('link_label', e.target.value)}
                maxLength={60}
                placeholder="Play on itch.io"
                className={inputClass}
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
              label="Visible on the website"
              hint="Turn off to hide the game (e.g. before launch)."
              checked={g.published}
              onChange={(v) => set('published', v)}
            />
            <Toggle
              label="Featured"
              hint="Shown in the big banner on the Games page."
              checked={g.featured}
              onChange={(v) => set('featured', v)}
            />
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
            hint="1:1, 512×512 recommended. Kept for small placements; optional."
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
            Deletes this game page, its images and its news posts. <b className="text-white">This cannot be undone.</b> To only take a game
            down for now, turn off <i>Visible on the website</i> instead.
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
