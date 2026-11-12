import { useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, ImagePlus, Loader2, X } from 'lucide-react'
import { uploadImage } from '../lib/upload'
import { LibraryButton } from './ImageField'
import { MediaLibrary } from './MediaLibrary'

/** Danh sách ảnh chụp màn hình: upload nhiều ảnh (bấm / kéo thả) hoặc chọn từ thư viện, đổi thứ tự, xoá. */
export function ScreenshotsField({
  value,
  onChange,
  folder
}: {
  value: string[]
  onChange(urls: string[]): void
  folder: string
}): React.JSX.Element {
  const [busy, setBusy] = useState(0)
  const [library, setLibrary] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const input = useRef<HTMLInputElement>(null)
  const latest = useRef(value)
  latest.current = value

  const add = async (files: File[]): Promise<void> => {
    setError(null)
    for (const f of files.filter((x) => x.type.startsWith('image/'))) {
      setBusy((n) => n + 1)
      try {
        const url = await uploadImage(f, folder)
        latest.current = [...latest.current, url]
        onChange(latest.current)
      } catch (err) {
        setError((err as Error).message)
      } finally {
        setBusy((n) => n - 1)
      }
    }
  }

  const move = (i: number, d: number): void => {
    const next = [...value]
    const j = i + d
    if (j < 0 || j >= next.length) return
    ;[next[i], next[j]] = [next[j]!, next[i]!]
    onChange(next)
  }

  return (
    <div>
      <div className="mb-1.5 flex items-baseline justify-between">
        <div className="text-xs font-semibold text-muted uppercase">Screenshots</div>
        <div className="flex items-center gap-3 text-xs text-muted">
          16:9, 1920×1080 recommended · shown in this order
          <LibraryButton onClick={() => setLibrary(true)} />
        </div>
      </div>
      <div
        className="grid grid-cols-3 gap-3"
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault()
          void add([...e.dataTransfer.files])
        }}
      >
        {value.map((url, i) => (
          <div key={url} className="group relative aspect-video overflow-hidden rounded-lg border border-line bg-bg">
            <img src={url} alt="" className="size-full object-cover" />
            <div className="absolute inset-x-0 bottom-0 flex justify-between bg-gradient-to-t from-black/80 to-transparent p-1.5 opacity-0 transition group-hover:opacity-100">
              <div className="flex gap-1">
                <IconBtn label="Move left" disabled={i === 0} onClick={() => move(i, -1)}>
                  <ChevronLeft size={14} />
                </IconBtn>
                <IconBtn label="Move right" disabled={i === value.length - 1} onClick={() => move(i, 1)}>
                  <ChevronRight size={14} />
                </IconBtn>
              </div>
              <IconBtn label="Remove" onClick={() => onChange(value.filter((x) => x !== url))}>
                <X size={14} />
              </IconBtn>
            </div>
            <span className="absolute top-1.5 left-1.5 rounded bg-black/60 px-1.5 text-[11px]">{i + 1}</span>
          </div>
        ))}
        <button
          type="button"
          onClick={() => input.current?.click()}
          className="flex aspect-video flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-line text-xs text-muted transition hover:border-white/30 hover:text-white"
        >
          {busy > 0 ? <Loader2 className="animate-spin" /> : <ImagePlus />}
          {busy > 0 ? `Uploading ${busy}…` : 'Add screenshots'}
        </button>
      </div>
      {error && <div className="mt-1 text-xs text-red-300">{error}</div>}
      <input
        ref={input}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif"
        multiple
        hidden
        onChange={(e) => {
          void add([...(e.target.files ?? [])])
          e.target.value = ''
        }}
      />
      {library && (
        <MediaLibrary
          multiple
          exclude={value}
          onPick={(urls) => {
            latest.current = [...latest.current, ...urls.filter((u) => !latest.current.includes(u))]
            onChange(latest.current)
          }}
          onClose={() => setLibrary(false)}
        />
      )}
    </div>
  )
}

function IconBtn(props: { label: string; onClick(): void; disabled?: boolean; children: React.ReactNode }): React.JSX.Element {
  return (
    <button
      type="button"
      title={props.label}
      aria-label={props.label}
      disabled={props.disabled}
      onClick={props.onClick}
      className="grid size-6 place-items-center rounded bg-black/60 text-white hover:bg-black/80 disabled:opacity-30"
    >
      {props.children}
    </button>
  )
}
