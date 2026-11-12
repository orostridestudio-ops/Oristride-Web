import { useEffect, useMemo, useState } from 'react'
import { Check, Images, Loader2, X } from 'lucide-react'
import { listLibrary, type LibraryImage, type UsageMap } from '../lib/mediaLibrary'
import { fmtBytes } from '../lib/releases'

type Filter = 'all' | 'unused' | 'games' | 'news'

/**
 * Hộp chọn ảnh đã upload trên CDN, để dùng lại thay vì upload lại.
 * Mỗi ảnh ghi rõ đang được game / tin nào dùng; ảnh "Unused" sẽ bị Clean up storage xoá nếu không ai Save để dùng nó.
 * multiple: chọn nhiều rồi bấm Add (screenshot, ảnh trong bài); không thì bấm một ảnh là chọn luôn.
 */
export function MediaLibrary({
  multiple = false,
  exclude = [],
  onPick,
  onClose
}: {
  multiple?: boolean
  /** Ảnh đã có ở chỗ đang chọn (ví dụ screenshot đã thêm): hiện mờ, không chọn lại được. */
  exclude?: string[]
  onPick(urls: string[]): void
  onClose(): void
}): React.JSX.Element {
  const [data, setData] = useState<{ images: LibraryImage[]; usage: UsageMap } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [filter, setFilter] = useState<Filter>('all')
  const [picked, setPicked] = useState<string[]>([])

  useEffect(() => {
    let alive = true
    listLibrary()
      .then((d) => alive && setData(d))
      .catch((err: Error) => alive && setError(err.message))
    return () => {
      alive = false
    }
  }, [])

  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const shown = useMemo(() => {
    if (!data) return []
    return data.images.filter((img) => {
      if (filter === 'unused') return !data.usage.has(img.url)
      if (filter === 'games') return img.key.startsWith('media/games/')
      if (filter === 'news') return img.key.startsWith('media/news/')
      return true
    })
  }, [data, filter])

  const choose = (url: string): void => {
    if (!multiple) {
      onPick([url])
      onClose()
      return
    }
    setPicked((p) => (p.includes(url) ? p.filter((x) => x !== url) : [...p, url]))
  }

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-black/70 p-6"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="flex max-h-full w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-line bg-panel shadow-2xl">
        <div className="flex items-center gap-3 border-b border-line px-5 py-3">
          <Images size={18} className="text-muted" />
          <h2 className="font-semibold">Image library</h2>
          <div className="ml-4 flex gap-1 text-sm">
            {(['all', 'games', 'news', 'unused'] as const).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setFilter(f)}
                className={`rounded-md px-2.5 py-1 capitalize ${filter === f ? 'bg-white/10 text-text' : 'text-muted hover:text-text'}`}
              >
                {f}
              </button>
            ))}
          </div>
          <button type="button" title="Close" onClick={onClose} className="ml-auto grid size-8 place-items-center rounded-lg hover:bg-white/10">
            <X size={16} />
          </button>
        </div>

        <div className="min-h-64 flex-1 overflow-y-auto p-5">
          {error && <div className="text-sm text-red-300">{error}</div>}
          {!data && !error && (
            <div className="grid h-48 place-items-center text-muted">
              <Loader2 className="animate-spin" />
            </div>
          )}
          {data && shown.length === 0 && (
            <div className="grid h-48 place-items-center text-sm text-muted">
              {filter === 'unused' ? 'Every image is in use.' : 'No images uploaded yet.'}
            </div>
          )}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {shown.map((img) => {
              const usedBy = data?.usage.get(img.url) ?? []
              const already = exclude.includes(img.url)
              const on = picked.includes(img.url)
              return (
                <button
                  key={img.key}
                  type="button"
                  disabled={already}
                  onClick={() => choose(img.url)}
                  title={usedBy.length ? `Used by:\n${usedBy.join('\n')}` : 'Not used by any game or news post'}
                  className={`group overflow-hidden rounded-lg border text-left transition disabled:cursor-not-allowed disabled:opacity-40 ${
                    on ? 'border-brand ring-2 ring-brand' : 'border-line hover:border-white/30'
                  }`}
                >
                  <div className="relative aspect-video bg-bg">
                    <img src={img.url} alt="" loading="lazy" className="size-full object-contain" />
                    {on && (
                      <span className="absolute top-1.5 right-1.5 grid size-6 place-items-center rounded-full bg-brand text-white">
                        <Check size={14} />
                      </span>
                    )}
                    {already && <span className="absolute top-1.5 left-1.5 rounded bg-black/70 px-1.5 text-[11px]">Already added</span>}
                  </div>
                  <div className="px-2 py-1.5 text-[11px] leading-tight">
                    {usedBy.length ? (
                      <div className="truncate text-text">
                        {usedBy[0]}
                        {usedBy.length > 1 && <span className="text-muted"> +{usedBy.length - 1}</span>}
                      </div>
                    ) : (
                      <div className="text-gold">Unused</div>
                    )}
                    <div className="text-muted">
                      {new Date(img.uploaded).toLocaleDateString()} · {fmtBytes(img.size)}
                    </div>
                  </div>
                </button>
              )
            })}
          </div>
        </div>

        <div className="flex items-center gap-3 border-t border-line px-5 py-3 text-xs text-muted">
          <span>Unused images are deleted by Clean up storage unless you pick one and save.</span>
          {multiple && (
            <button
              type="button"
              disabled={picked.length === 0}
              onClick={() => {
                onPick(picked)
                onClose()
              }}
              className="ml-auto rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-40"
            >
              Add {picked.length || ''} image{picked.length === 1 ? '' : 's'}
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
