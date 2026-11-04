import { useState, type FormEvent } from 'react'
import { Loader2 } from 'lucide-react'
import { Logo } from '../components/Logo'
import { errorText, supabase } from '../lib/supabase'

export default function Login(): React.JSX.Element {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const google = async (): Promise<void> => {
    setError(null)
    const { error: err } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: window.location.origin, queryParams: { prompt: 'select_account' } }
    })
    if (err) setError(errorText(err))
  }

  const submit = async (e: FormEvent): Promise<void> => {
    e.preventDefault()
    setBusy(true)
    setError(null)
    const { error: err } = await supabase.auth.signInWithPassword({ email, password })
    setBusy(false)
    if (err) setError(err.code === 'invalid_credentials' ? 'Email hoặc mật khẩu không đúng.' : errorText(err))
  }

  return (
    <div className="grid min-h-screen place-items-center p-6">
      <div className="w-[380px] rounded-2xl border border-line bg-panel p-8">
        <div className="mb-1 flex items-center gap-2 text-lg font-bold">
          <Logo size={24} /> Orostride CMS
        </div>
        <p className="mb-6 text-sm text-muted">Dành cho thành viên studio. Đăng nhập bằng tài khoản đã được cấp quyền admin.</p>
        <button
          onClick={() => void google()}
          className="mb-5 flex w-full items-center justify-center gap-2 rounded-lg bg-white py-2.5 font-semibold text-[#1f1f1f] hover:bg-white/90"
        >
          Đăng nhập bằng Google
        </button>
        <form onSubmit={(e) => void submit(e)} className="flex flex-col gap-3">
          <input
            type="email"
            required
            placeholder="Email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="rounded-lg border border-line bg-bg px-3 py-2.5 outline-none focus:border-brand"
          />
          <input
            type="password"
            required
            placeholder="Mật khẩu"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="rounded-lg border border-line bg-bg px-3 py-2.5 outline-none focus:border-brand"
          />
          {error && <div className="rounded-lg bg-red-500/15 px-3 py-2 text-sm text-red-300">{error}</div>}
          <button
            disabled={busy}
            className="flex items-center justify-center gap-2 rounded-lg bg-brand py-2.5 font-bold text-white hover:bg-brand-hover disabled:opacity-60"
          >
            {busy && <Loader2 size={16} className="animate-spin" />} Đăng nhập
          </button>
        </form>
      </div>
    </div>
  )
}
