import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { AlertTriangle } from 'lucide-react'

interface ConfirmOptions {
  title: string
  message: ReactNode
  confirmLabel: string
  cancelLabel?: string
  /** Nút xác nhận màu đỏ (hành động phá huỷ: gỡ game, thoát khi đang tải…). */
  danger?: boolean
}

const ConfirmContext = createContext<((o: ConfirmOptions) => Promise<boolean>) | null>(null)

/** Hộp thoại xác nhận theo phong cách launcher — thay cho hộp thoại mặc định của Windows. */
export function ConfirmProvider({ children }: { children: ReactNode }): React.JSX.Element {
  const [opts, setOpts] = useState<ConfirmOptions | null>(null)
  const resolver = useRef<((v: boolean) => void) | null>(null)

  const confirm = useCallback((o: ConfirmOptions) => {
    resolver.current?.(false)
    setOpts(o)
    return new Promise<boolean>((resolve) => {
      resolver.current = resolve
    })
  }, [])

  const close = (v: boolean): void => {
    resolver.current?.(v)
    resolver.current = null
    setOpts(null)
  }

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      {opts && <ConfirmDialog opts={opts} onClose={close} />}
    </ConfirmContext.Provider>
  )
}

export function useConfirm(): (o: ConfirmOptions) => Promise<boolean> {
  const ctx = useContext(ConfirmContext)
  if (!ctx) throw new Error('useConfirm must be used inside <ConfirmProvider>')
  return ctx
}

function ConfirmDialog({ opts, onClose }: { opts: ConfirmOptions; onClose(v: boolean): void }): React.JSX.Element {
  const cancelRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    cancelRef.current?.focus()
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') onClose(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <div
      className="fixed inset-0 z-[60] grid place-items-center bg-black/60 p-6 backdrop-blur-sm"
      onMouseDown={(e) => e.target === e.currentTarget && onClose(false)}
    >
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-title"
        className="w-[420px] animate-[fadeIn_140ms_ease-out] rounded-2xl border border-line bg-panel p-6 shadow-2xl"
      >
        <div className="mb-4 flex items-start gap-4">
          {opts.danger && (
            <div className="grid size-10 shrink-0 place-items-center rounded-full bg-red-500/15 text-red-300">
              <AlertTriangle size={20} />
            </div>
          )}
          <div className="min-w-0">
            <h2 id="confirm-title" className="font-display text-lg font-bold">
              {opts.title}
            </h2>
            <div className="mt-1 text-sm leading-relaxed text-muted">{opts.message}</div>
          </div>
        </div>
        <div className="flex justify-end gap-2">
          <button ref={cancelRef} onClick={() => onClose(false)} className="rounded-lg bg-white/10 px-4 py-2 text-sm font-semibold hover:bg-white/20">
            {opts.cancelLabel ?? 'Cancel'}
          </button>
          <button
            onClick={() => onClose(true)}
            className={`rounded-lg px-4 py-2 text-sm font-semibold ${
              opts.danger ? 'bg-red-500/90 text-white hover:bg-red-500' : 'bg-brand text-on-brand hover:bg-brand-hover'
            }`}
          >
            {opts.confirmLabel}
          </button>
        </div>
      </div>
    </div>
  )
}
