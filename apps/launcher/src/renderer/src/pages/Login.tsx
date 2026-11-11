import { useEffect, useState } from 'react'
import { Navigate } from 'react-router-dom'
import { ExternalLink, Loader2 } from 'lucide-react'
import { Logo } from '../components/Logo'
import { useAuth } from '../state/auth'

/**
 * Đăng nhập chỉ bằng Google: không mật khẩu, không email xác nhận, không "quên mật khẩu".
 * Google mở trong trình duyệt của máy, kết quả quay về launcher qua cổng 127.0.0.1 (xem main/services/auth.ts).
 */
export default function Login(): React.JSX.Element {
  const { user } = useAuth()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  if (user) return <Navigate to="/" replace />

  const onGoogle = async (): Promise<void> => {
    setError(null)
    setBusy(true)
    try {
      const r = await window.launcher.auth.signInWithGoogle()
      if (!r.ok) setError(r.error)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="relative grid flex-1 place-items-center overflow-auto py-8">
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(60% 60% at 80% 20%, #d6453526 0%, transparent 60%), radial-gradient(50% 60% at 10% 90%, #a8322a1a 0%, transparent 60%)'
        }}
      />
      <div className="relative w-[480px] max-w-[calc(100vw-48px)] rounded-2xl border border-line bg-panel/90 p-8 text-center shadow-2xl backdrop-blur">
        <div className="mb-5 flex justify-center">
          <Logo size={64} />
        </div>
        <h1 className="font-display text-2xl font-bold">Welcome to Orostride</h1>
        <p className="mt-2 mb-7 text-sm text-muted">Sign in to get, download and play Orostride Studio games.</p>

        {busy ? (
          <GoogleWaiting onCancel={() => void window.launcher.auth.cancelGoogle()} />
        ) : (
          <>
            <button
              type="button"
              onClick={() => void onGoogle()}
              className="flex w-full items-center justify-center gap-3 rounded-lg bg-white py-3 font-semibold text-[#1f1f1f] transition hover:bg-white/90"
            >
              <GoogleIcon />
              Continue with Google
            </button>
            {error && <div className="mt-4 rounded-lg bg-red-500/15 px-3 py-2 text-left text-sm text-red-300">{error}</div>}
            <p className="mt-6 text-xs leading-relaxed text-muted">
              No Orostride password needed. We only use your Google name, email and profile picture.
            </p>
          </>
        )}
      </div>
    </div>
  )
}

function GoogleWaiting({ onCancel }: { onCancel(): void }): React.JSX.Element {
  const [slow, setSlow] = useState(false)
  useEffect(() => {
    const t = window.setTimeout(() => setSlow(true), 30_000)
    return () => window.clearTimeout(t)
  }, [])
  return (
    <div className="flex flex-col items-center gap-4 py-2">
      <Loader2 size={36} className="animate-spin text-brand" />
      <div>
        <div className="font-semibold">Waiting for you to sign in in your browser…</div>
        <p className="mt-1 flex items-center justify-center gap-1 text-sm text-muted">
          Finish in the tab that just opened <ExternalLink size={14} />
        </p>
      </div>
      {slow && <p className="text-xs text-muted">Browser showed an error or didn't return to the launcher? Cancel and try again.</p>}
      <button onClick={onCancel} className="rounded-lg bg-white/10 px-4 py-2 text-sm hover:bg-white/20">
        Cancel
      </button>
    </div>
  )
}

function GoogleIcon(): React.JSX.Element {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  )
}
