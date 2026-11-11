import { useState } from 'react'
import { Logo } from '../components/Logo'
import { errorText, supabase } from '../lib/supabase'

/** Đăng nhập CMS chỉ bằng Google; quyền admin do bảng `admins` trên Supabase quyết định. */
export default function Login(): React.JSX.Element {
  const [error, setError] = useState<string | null>(null)

  const google = async (): Promise<void> => {
    setError(null)
    const { error: err } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: window.location.origin, queryParams: { prompt: 'select_account' } }
    })
    if (err) setError(errorText(err))
  }

  return (
    <div className="grid min-h-screen place-items-center p-6">
      <div className="w-full max-w-[380px] rounded-2xl border border-line bg-panel p-8 text-center">
        <div className="mb-4 flex justify-center">
          <Logo size={56} />
        </div>
        <div className="text-lg font-bold">Orostride CMS</div>
        <p className="mt-1 mb-6 text-sm text-muted">For studio members. Sign in with a Google account that has admin access.</p>
        <button
          onClick={() => void google()}
          className="flex w-full items-center justify-center gap-2 rounded-lg bg-white py-2.5 font-semibold text-[#1f1f1f] hover:bg-white/90"
        >
          Sign in with Google
        </button>
        {error && <div className="mt-4 rounded-lg bg-red-500/15 px-3 py-2 text-left text-sm text-red-300">{error}</div>}
      </div>
    </div>
  )
}
