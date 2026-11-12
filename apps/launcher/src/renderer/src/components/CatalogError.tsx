import { useState } from 'react'
import { Loader2, RefreshCw, WifiOff } from 'lucide-react'
import { useCatalog } from '../state/catalog'

/**
 * Không tải được danh sách game và trên máy cũng chưa có bản lưu (thường là lần đầu mở launcher khi mất mạng).
 * Thay cho "Nothing here yet" — để người chơi không tưởng studio chưa có game nào.
 */
export function CatalogError({ message }: { message: string }): React.JSX.Element {
  const { refresh } = useCatalog()
  const [busy, setBusy] = useState(false)
  return (
    <div className="grid h-full place-items-center p-8">
      <div className="flex max-w-md flex-col items-center gap-4 text-center">
        <WifiOff size={44} className="text-muted" />
        <div>
          <div className="font-display text-2xl font-bold">Couldn't load our games</div>
          <p className="mt-1 text-sm text-muted">{message} Check your internet connection, then try again.</p>
        </div>
        <button
          disabled={busy}
          onClick={async () => {
            setBusy(true)
            try {
              await refresh()
            } finally {
              setBusy(false)
            }
          }}
          className="inline-flex items-center gap-2 rounded-xl bg-brand px-5 py-2.5 text-sm font-bold text-on-brand hover:bg-brand-hover disabled:opacity-70"
        >
          {busy ? <Loader2 size={16} className="animate-spin" /> : <RefreshCw size={16} />}
          {busy ? 'Trying…' : 'Try again'}
        </button>
      </div>
    </div>
  )
}
