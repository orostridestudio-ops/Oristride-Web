import { useEffect, useState, type FormEvent } from 'react'
import { Navigate } from 'react-router-dom'
import { ExternalLink, Loader2, MailCheck } from 'lucide-react'
import { Logo } from '../components/Logo'
import { useAuth } from '../state/auth'

type Mode = 'signin' | 'signup' | 'reset'

const TITLES: Record<Mode, string> = { signin: 'Sign in', signup: 'Create account', reset: 'Reset password' }

export default function Login(): React.JSX.Element {
  const { user } = useAuth()
  const [mode, setMode] = useState<Mode>('signin')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [displayName, setDisplayName] = useState('')
  const [busy, setBusy] = useState<'form' | 'google' | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  if (user) return <Navigate to="/" replace />

  const switchMode = (m: Mode): void => {
    setMode(m)
    setError(null)
    setNotice(null)
  }

  const onSubmit = async (e: FormEvent): Promise<void> => {
    e.preventDefault()
    setError(null)
    setNotice(null)
    setBusy('form')
    try {
      const auth = window.launcher.auth
      if (mode === 'signin') {
        const r = await auth.signIn(email, password)
        if (!r.ok) setError(r.error)
      } else if (mode === 'signup') {
        if (password.length < 6) {
          setError('Password must be at least 6 characters.')
          return
        }
        const r = await auth.signUp(email, password, displayName)
        if (!r.ok) setError(r.error)
        else if (r.needsEmailConfirmation) {
          setNotice(`We sent a confirmation email to ${email}. Click the link in it, then come back and sign in.`)
          setMode('signin')
          setPassword('')
        }
      } else {
        const r = await auth.resetPassword(email)
        if (!r.ok) setError(r.error)
        else setNotice(`If ${email} has an account, you'll receive an email to reset your password.`)
      }
    } finally {
      setBusy(null)
    }
  }

  const onGoogle = async (): Promise<void> => {
    setError(null)
    setNotice(null)
    setBusy('google')
    try {
      const r = await window.launcher.auth.signInWithGoogle()
      if (!r.ok) setError(r.error)
    } finally {
      setBusy(null)
    }
  }

  const input =
    'mb-4 w-full rounded-lg border border-line bg-bg px-3 py-2.5 outline-none focus:border-brand disabled:opacity-50'
  const label = 'mb-1 block text-xs font-semibold text-muted uppercase'

  return (
    <div className="relative grid flex-1 place-items-center overflow-auto py-8">
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(60% 60% at 80% 20%, #f2b54426 0%, transparent 60%), radial-gradient(50% 60% at 10% 90%, #f5b83d1a 0%, transparent 60%)'
        }}
      />
      <div className="relative w-[400px] rounded-2xl border border-line bg-panel/90 p-8 shadow-2xl backdrop-blur">
        <div className="mb-6 flex items-center gap-3">
          <Logo size={28} />
          <h1 className="font-display text-2xl font-bold">{TITLES[mode]}</h1>
        </div>

        {busy === 'google' ? (
          <GoogleWaiting onCancel={() => void window.launcher.auth.cancelGoogle()} />
        ) : (
          <>
            {mode !== 'reset' && (
              <>
                <button
                  type="button"
                  onClick={() => void onGoogle()}
                  disabled={busy !== null}
                  className="flex w-full items-center justify-center gap-3 rounded-lg bg-white py-2.5 font-semibold text-[#1f1f1f] transition hover:bg-white/90 disabled:opacity-50"
                >
                  <GoogleIcon />
                  Continue with Google
                </button>
                <div className="my-5 flex items-center gap-3 text-xs text-muted">
                  <div className="h-px flex-1 bg-line" />
                  or use email
                  <div className="h-px flex-1 bg-line" />
                </div>
              </>
            )}

            <form onSubmit={(e) => void onSubmit(e)}>
              {mode === 'signup' && (
                <>
                  <label className={label}>Display name</label>
                  <input
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    maxLength={32}
                    placeholder="Your in-game name"
                    className={input}
                    disabled={busy !== null}
                  />
                </>
              )}
              <label className={label}>Email</label>
              <input
                type="email"
                required
                autoFocus
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className={input}
                disabled={busy !== null}
              />
              {mode !== 'reset' && (
                <>
                  <div className="flex items-baseline justify-between">
                    <label className={label}>Password</label>
                    {mode === 'signin' && (
                      <button type="button" onClick={() => switchMode('reset')} className="text-xs text-muted hover:text-white">
                        Forgot password?
                      </button>
                    )}
                  </div>
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={mode === 'signup' ? 'At least 6 characters' : ''}
                    autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                    className={input}
                    disabled={busy !== null}
                  />
                </>
              )}

              {error && <div className="mb-4 rounded-lg bg-red-500/15 px-3 py-2 text-sm text-red-300">{error}</div>}
              {notice && (
                <div className="mb-4 flex gap-2 rounded-lg bg-green-500/10 px-3 py-2 text-sm text-green-300">
                  <MailCheck size={18} className="mt-0.5 shrink-0" />
                  {notice}
                </div>
              )}

              <button
                type="submit"
                disabled={busy !== null}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-brand py-3 font-bold tracking-wide text-on-brand hover:bg-brand-hover disabled:opacity-60"
              >
                {busy === 'form' && <Loader2 size={18} className="animate-spin" />}
                {mode === 'signin' ? 'SIGN IN' : mode === 'signup' ? 'CREATE ACCOUNT' : 'SEND RESET EMAIL'}
              </button>
            </form>

            <p className="mt-5 text-center text-sm text-muted">
              {mode === 'signin' ? (
                <>
                  Don't have an account?{' '}
                  <button onClick={() => switchMode('signup')} className="font-semibold text-white hover:underline">
                    Sign up
                  </button>
                </>
              ) : (
                <button onClick={() => switchMode('signin')} className="font-semibold text-white hover:underline">
                  ← Back to sign in
                </button>
              )}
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
    <div className="flex flex-col items-center gap-4 py-6 text-center">
      <Loader2 size={36} className="animate-spin text-brand" />
      <div>
        <div className="font-semibold">Waiting for you to sign in in your browser…</div>
        <p className="mt-1 flex items-center justify-center gap-1 text-sm text-muted">
          Finish in the tab that just opened <ExternalLink size={14} />
        </p>
      </div>
      {slow && (
        <p className="text-xs text-muted">
          Browser showed an error or didn't return to the launcher? Cancel and try again, or use email.
        </p>
      )}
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
