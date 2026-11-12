import { useRef, useState } from 'react'
import { ImagePlus, Images, Loader2, X } from 'lucide-react'
import { uploadImage } from '../lib/upload'
import { MediaLibrary } from './MediaLibrary'

/** Ô chọn ảnh: bấm hoặc kéo thả để upload, hoặc chọn lại ảnh đã upload (Library); hiện ảnh xem trước, nút xoá. */
export function ImageField({
  label,
  hint,
  value,
  onChange,
  folder,
  aspect
}: {
  label: string
  hint?: string
  value: string | null
  onChange(url: string | null): void
  folder: string
  /** tỉ lệ khung xem trước, ví dụ '16/9' */
  aspect: string
}): React.JSX.Element {
  const [busy, setBusy] = useState(false)
  const [library, setLibrary] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const input = useRef<HTMLInputElement>(null)

  const upload = async (file: File | undefined): Promise<void> => {
    if (!file) return
    setBusy(true)
    setError(null)
    try {
      onChange(await uploadImage(file, folder))
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between">
        <div className="text-xs font-semibold text-muted uppercase">{label}</div>
        <LibraryButton onClick={() => setLibrary(true)} />
      </div>
      <div
        onClick={() => !busy && input.current?.click()}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault()
          void upload(e.dataTransfer.files[0])
        }}
        style={{ aspectRatio: aspect }}
        className="group relative grid cursor-pointer place-items-center overflow-hidden rounded-xl border border-dashed border-line bg-bg transition hover:border-white/30"
      >
        {value ? (
          <>
            <img src={value} alt="" className="absolute inset-0 size-full object-cover" />
            <button
              type="button"
              title="Remove image"
              onClick={(e) => {
                e.stopPropagation()
                onChange(null)
              }}
              className="absolute top-2 right-2 grid size-7 place-items-center rounded-full bg-black/60 text-white opacity-0 transition group-hover:opacity-100"
            >
              <X size={14} />
            </button>
          </>
        ) : (
          <div className="flex flex-col items-center gap-1 p-4 text-center text-xs text-muted">
            {busy ? <Loader2 className="animate-spin" /> : <ImagePlus />}
            {busy ? 'Uploading…' : 'Click or drop an image here'}
          </div>
        )}
        {busy && value && (
          <div className="absolute inset-0 grid place-items-center bg-black/50">
            <Loader2 className="animate-spin" />
          </div>
        )}
      </div>
      {hint && <div className="mt-1 text-xs text-muted">{hint}</div>}
      {error && <div className="mt-1 text-xs text-red-300">{error}</div>}
      <input
        ref={input}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif"
        hidden
        onChange={(e) => {
          void upload(e.target.files?.[0])
          e.target.value = ''
        }}
      />
      {library && <MediaLibrary onPick={([url]) => url && onChange(url)} onClose={() => setLibrary(false)} />}
    </div>
  )
}

/** Nút nhỏ mở thư viện ảnh, đặt cạnh nhãn của ô ảnh. */
export function LibraryButton({ onClick }: { onClick(): void }): React.JSX.Element {
  return (
    <button type="button" onClick={onClick} className="flex items-center gap-1 text-xs text-muted hover:text-text">
      <Images size={13} />
      Library
    </button>
  )
}
