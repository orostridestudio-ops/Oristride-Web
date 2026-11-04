import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, Loader2 } from 'lucide-react'
import { Banner, Field, inputClass, Toggle } from '../components/Form'
import { ImageField } from '../components/ImageField'
import { errorText, supabase, type GameRow } from '../lib/supabase'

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
  published: false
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
  const [g, setG] = useState<GameRow | null>(isNew ? EMPTY : null)
  const [idTouched, setIdTouched] = useState(false)
  const [tagsText, setTagsText] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState<string | null>(null)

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
          setG(data as GameRow)
          setTagsText((data as GameRow).tags.join(', '))
        }
      })
  }, [id, isNew])

  if (!g) return <div className="p-8">{error ? <Banner kind="error">{error}</Banner> : <Loader2 className="animate-spin text-muted" />}</div>

  const set = <K extends keyof GameRow>(k: K, v: GameRow[K]): void => {
    setG({ ...g, [k]: v })
    setSaved(null)
  }

  const save = async (): Promise<void> => {
    setError(null)
    if (!g.title.trim()) return setError('Game cần có tên.')
    if (!ID_RE.test(g.id)) return setError('Mã game chỉ gồm chữ thường, số và dấu gạch ngang (2–49 ký tự).')
    if (!/^#[0-9a-fA-F]{6}$/.test(g.accent)) return setError('Màu nhấn phải có dạng #rrggbb.')
    setSaving(true)
    const row: GameRow = {
      ...g,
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
    setSaved('Đã lưu. Launcher sẽ cập nhật trong vài phút.')
    if (isNew) navigate(`/games/${row.id}`, { replace: true })
  }

  return (
    <div className="mx-auto max-w-5xl p-8">
      <div className="mb-6 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Link to="/games" className="rounded-lg p-2 text-muted hover:bg-white/5 hover:text-white">
            <ArrowLeft size={18} />
          </Link>
          <h1 className="font-display text-2xl font-bold">{isNew ? 'Thêm game' : g.title}</h1>
        </div>
        <button
          disabled={saving}
          onClick={() => void save()}
          className="flex items-center gap-2 rounded-lg bg-brand px-5 py-2 text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-50"
        >
          {saving && <Loader2 size={14} className="animate-spin" />} Lưu
        </button>
      </div>

      <div className="mb-4 flex flex-col gap-2">
        {error && <Banner kind="error">{error}</Banner>}
        {saved && <Banner kind="ok">{saved}</Banner>}
      </div>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[1fr_320px]">
        <div className="flex flex-col gap-4">
          <Field label="Tên game">
            <input
              value={g.title}
              onChange={(e) => {
                const title = e.target.value
                setG({ ...g, title, id: isNew && !idTouched ? slugify(title) : g.id })
              }}
              className={inputClass}
            />
          </Field>
          <Field
            label="Mã game (id)"
            hint={
              isNew ? (
                <>
                  Không đổi được sau khi tạo. Dùng đúng mã này khi phát hành: <code className="text-gold">--game {g.id || 'ma-game'}</code>
                </>
              ) : (
                'Mã game không đổi được.'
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
          <Field label="Câu giới thiệu ngắn">
            <input value={g.tagline} onChange={(e) => set('tagline', e.target.value)} maxLength={120} className={inputClass} />
          </Field>
          <Field label="Mô tả">
            <textarea value={g.description} onChange={(e) => set('description', e.target.value)} rows={6} className={inputClass} />
          </Field>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Nhà phát triển">
              <input value={g.developer} onChange={(e) => set('developer', e.target.value)} className={inputClass} />
            </Field>
            <Field label="Thể loại" hint="Cách nhau bằng dấu phẩy.">
              <input value={tagsText} onChange={(e) => setTagsText(e.target.value)} placeholder="Hành động, Arcade" className={inputClass} />
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Màu nhấn" hint="Dùng khi chưa có ảnh.">
              <div className="flex gap-2">
                <input type="color" value={g.accent} onChange={(e) => set('accent', e.target.value)} className="h-9 w-12 cursor-pointer rounded border border-line bg-bg" />
                <input value={g.accent} onChange={(e) => set('accent', e.target.value)} className={`${inputClass} font-mono`} />
              </div>
            </Field>
            <Field label="Thứ tự hiển thị" hint="Số nhỏ đứng trước.">
              <input type="number" value={g.sort_order} onChange={(e) => set('sort_order', Number(e.target.value) || 0)} className={inputClass} />
            </Field>
          </div>
          <div className="flex flex-col gap-3 rounded-xl border border-line bg-panel p-4">
            <Toggle
              label="Hiện trong launcher"
              hint="Tắt để giấu game (ví dụ trước ngày ra mắt). Người đã cài vẫn giữ game trên máy."
              checked={g.published}
              onChange={(v) => set('published', v)}
            />
            <Toggle label="Game nổi bật" hint="Hiện ở banner lớn Trang chủ." checked={g.featured} onChange={(v) => set('featured', v)} />
          </div>
        </div>

        <aside className="flex flex-col gap-5">
          <ImageField
            label="Banner (ngang)"
            hint="16:9, khuyên dùng 1920×1080."
            value={g.banner_url}
            onChange={(v) => set('banner_url', v)}
            folder={`games/${g.id || 'new'}`}
            aspect="16/9"
          />
          <ImageField
            label="Ảnh bìa (dọc)"
            hint="3:4, khuyên dùng 600×800."
            value={g.cover_url}
            onChange={(v) => set('cover_url', v)}
            folder={`games/${g.id || 'new'}`}
            aspect="3/4"
          />
        </aside>
      </div>
    </div>
  )
}
