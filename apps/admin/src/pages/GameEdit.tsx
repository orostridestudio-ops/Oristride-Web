import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, Loader2, Plus, Trash2, X } from 'lucide-react'
import { Banner, Field, inputClass, Toggle } from '../components/Form'
import { ImageField } from '../components/ImageField'
import { ScreenshotsField } from '../components/ScreenshotsField'
import { RichEditor } from '../components/RichEditor'
import { GAME_PLATFORMS, GAME_STATUSES, MAX_GAME_LINKS, gameLinks, isVideoFileUrl, parseItchEmbed, youtubeId, type GamePlatform, type GameStatus } from '@shared/content'
import { getGame, saveGame, type GameDraft } from '../lib/content'
import { deleteGamePermanently } from '../lib/deleteGame'

const ID_RE = /^[a-z0-9][a-z0-9-]{1,48}$/

const EMPTY: GameDraft = {
  id: '',
  title: '',
  tagline: '',
  description: '',
  how_to_play: '',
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
  links: [],
  status: null,
  platforms: [],
  trailer_url: null,
  embed: null
}

/** Mô tả cũ là chữ thường → đoạn văn HTML cho trình soạn thảo. */
function textToHtml(text: string): string {
  if (!text.trim() || /^\s*<(p|h[23]|ul|ol|blockquote)[\s>]/i.test(text)) return text
  const esc = (t: string): string => t.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]!)
  return text
    .split(/\n{2,}/)
    .map((para) => `<p>${esc(para.trim()).replace(/\n/g, '<br>')}</p>`)
    .join('')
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
  const [embedText, setEmbedText] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState<string | null>(null)
  const [confirmDelete, setConfirmDelete] = useState('')
  const [deleting, setDeleting] = useState(false)

  useEffect(() => {
    if (isNew) return
    getGame(id)
      .then((data) => {
        // Ô "Game link" cũ (một nút) chuyển thành nút đầu tiên; mô tả chữ thường chuyển thành đoạn văn.
        const row: GameDraft = {
          ...EMPTY,
          ...data,
          links: gameLinks(data),
          link_url: null,
          link_label: '',
          platforms: data.platforms ?? [],
          description: textToHtml(data.description ?? ''),
          how_to_play: data.how_to_play ?? ''
        }
        setG(row)
        setTagsText(row.tags.join(', '))
        setEmbedText(row.embed ? `<iframe src="${row.embed.url}" width="${row.embed.width}" height="${row.embed.height}"></iframe>` : '')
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
    const links = (g.links ?? []).map((l) => ({ label: l.label.trim(), url: l.url.trim() })).filter((l) => l.url)
    if (links.some((l) => !/^https:\/\/\S+$/i.test(l.url))) return setError('Store links must start with https://')
    const trailer = g.trailer_url?.trim() || null
    if (trailer && !youtubeId(trailer) && !isVideoFileUrl(trailer))
      return setError('Trailer must be a YouTube link or an https link to an .mp4 / .webm file.')
    const embed = embedText.trim() ? parseItchEmbed(embedText) : null
    if (embedText.trim() && !embed)
      return setError('Play in browser: paste the embed code from itch.io (an <iframe> with https://itch.io/embed-upload/…).')
    setSaving(true)
    const row: GameDraft = {
      ...g,
      embed,
      title: g.title.trim(),
      tagline: g.tagline.trim(),
      links,
      trailer_url: trailer,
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
                  Can't be changed later. The game's page will be{' '}
                  <code className="text-gold">orostride.com/game/?id={g.id || 'game-id'}</code>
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
          <div>
            <div className="mb-1.5 text-xs font-semibold text-muted uppercase">Description</div>
            <RichEditor
                value={g.description}
                onChange={(html) => set('description', html)}
                onError={setError}
                folder={`games/${g.id || 'new'}`}
                placeholder="About the game: story, key features (use the bullet list), what makes it special…"
              />
            <div className="mt-1 text-xs text-muted">Bold, headings and bullet lists work here. Tip: a “Key features” heading with a bullet list reads best.</div>
          </div>
          <div>
            <div className="mb-1.5 text-xs font-semibold text-muted uppercase">How to play</div>
            <RichEditor
              value={g.how_to_play ?? ''}
              onChange={(html) => set('how_to_play', html)}
              onError={setError}
              folder={`games/${g.id || 'new'}`}
              placeholder="Controls (one per bullet, e.g. “Jump: Space”), the goal, tips, a short FAQ…"
            />
            <div className="mt-1 text-xs text-muted">
              Shown as its own “How to play” section right under the game. Write it yourself: controls, the goal, tips and a few FAQ
              answers. Original text here helps search engines and ad review.
            </div>
          </div>
          <Field
            label="Play in browser (itch.io embed)"
            hint="On itch.io: Edit game → Embed game, or the game page → Embed → Copy the iframe code for the HTML5 game. Paste the whole <iframe …> here (its width/height set the player shape). Empty = download-only game: the site shows store buttons instead of a player."
          >
            <textarea
              value={embedText}
              onChange={(e) => {
                setEmbedText(e.target.value)
                setSaved(null)
              }}
              rows={3}
              placeholder='<iframe src="https://itch.io/embed-upload/12345678?color=1b1a20" width="960" height="600" …></iframe>'
              className={`${inputClass} font-mono text-xs`}
            />
            {embedText.trim() && (
              <div className="mt-1 text-xs text-muted">
                {(() => {
                  const e = parseItchEmbed(embedText)
                  return e ? `✓ Player ${e.width}×${e.height}: ${e.url}` : '✗ Not an itch.io embed link yet.'
                })()}
              </div>
            )}
          </Field>
          <Field
            label="Trailer"
            hint="YouTube link (youtube.com/watch?v=…, youtu.be/…) or an https link to an .mp4 / .webm file. Shown first in the game's media."
          >
            <input
              value={g.trailer_url ?? ''}
              onChange={(e) => set('trailer_url', e.target.value || null)}
              placeholder="https://www.youtube.com/watch?v=…"
              className={inputClass}
            />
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
          <StoreLinks value={g.links ?? []} onChange={(v) => set('links', v)} />
          <div className="grid grid-cols-[220px_1fr] gap-4">
            <Field label="Status" hint="Badge on the game card and page. Empty = from the release date.">
              <select
                value={g.status ?? ''}
                onChange={(e) => set('status', (e.target.value || null) as GameStatus | null)}
                className={`${inputClass} [color-scheme:dark]`}
              >
                <option value="">Automatic</option>
                {Object.entries(GAME_STATUSES).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </select>
            </Field>
            <div>
              <div className="mb-1.5 text-xs font-semibold text-muted uppercase">Platforms</div>
              <div className="flex flex-wrap gap-2">
                {Object.entries(GAME_PLATFORMS).map(([k, label]) => {
                  const on = (g.platforms ?? []).includes(k as GamePlatform)
                  return (
                    <button
                      key={k}
                      type="button"
                      aria-pressed={on}
                      onClick={() =>
                        set('platforms', on ? (g.platforms ?? []).filter((p) => p !== k) : [...(g.platforms ?? []), k as GamePlatform])
                      }
                      className={`rounded-full border px-3 py-1.5 text-sm transition ${
                        on ? 'border-brand bg-brand/20 text-white' : 'border-line text-muted hover:border-white/30 hover:text-white'
                      }`}
                    >
                      {on ? '✓ ' : ''}
                      {label}
                    </button>
                  )
                })}
              </div>
              <div className="mt-1 text-xs text-muted">Shown as icons on the game page and card.</div>
            </div>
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

/** Nút cửa hàng (Steam, itch.io…): tối đa 3, nút đầu là nút chính trên trang game. */
function StoreLinks({
  value,
  onChange
}: {
  value: { label: string; url: string }[]
  onChange(v: { label: string; url: string }[]): void
}): React.JSX.Element {
  const rows = value.length ? value : [{ label: '', url: '' }]
  const update = (i: number, patch: Partial<{ label: string; url: string }>): void =>
    onChange(rows.map((r, j) => (j === i ? { ...r, ...patch } : r)))
  return (
    <div>
      <div className="mb-1.5 text-xs font-semibold text-muted uppercase">Store links</div>
      <div className="flex flex-col gap-2">
        {rows.map((r, i) => (
          <div key={i} className="grid grid-cols-[110px_1fr_200px_36px] items-center gap-2">
            <span className={`text-xs font-semibold ${i === 0 ? 'text-brand' : 'text-muted'}`}>{i === 0 ? 'Main button' : `Button ${i + 1}`}</span>
            <input
              value={r.url}
              onChange={(e) => update(i, { url: e.target.value })}
              placeholder={i === 0 ? 'https://store.steampowered.com/app/…' : 'https://orostride.itch.io/…'}
              className={inputClass}
            />
            <input
              value={r.label}
              onChange={(e) => update(i, { label: e.target.value })}
              maxLength={60}
              placeholder={i === 0 ? 'Wishlist on Steam' : 'Play free demo on itch.io'}
              className={inputClass}
            />
            <button
              type="button"
              title="Remove"
              onClick={() => onChange(rows.filter((_, j) => j !== i))}
              className="grid size-9 place-items-center rounded-lg text-muted hover:bg-white/5 hover:text-white"
            >
              <X size={16} />
            </button>
          </div>
        ))}
      </div>
      {rows.length < MAX_GAME_LINKS && (
        <button
          type="button"
          onClick={() => onChange([...rows, { label: '', url: '' }])}
          className="mt-2 flex items-center gap-1.5 text-sm font-semibold text-muted hover:text-white"
        >
          <Plus size={14} /> Add a button
        </button>
      )}
      <div className="mt-1 text-xs text-muted">Leave empty to show info only. The main button is the big red one; the others sit next to it.</div>
    </div>
  )
}
