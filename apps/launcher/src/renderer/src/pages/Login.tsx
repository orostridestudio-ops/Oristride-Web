import { useState, type FormEvent } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { Rocket } from 'lucide-react'
import { useAuth } from '../state/auth'

export default function Login(): React.JSX.Element {
  const { user, signIn } = useAuth()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')

  if (user) return <Navigate to="/" replace />

  const onSubmit = async (e: FormEvent): Promise<void> => {
    e.preventDefault()
    await signIn(email.trim() || 'player@dev.local')
    navigate('/', { replace: true })
  }

  return (
    <div className="relative grid flex-1 place-items-center overflow-hidden">
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(60% 60% at 80% 20%, #ff5a3633 0%, transparent 60%), radial-gradient(50% 60% at 10% 90%, #6d5dfc22 0%, transparent 60%)'
        }}
      />
      <form
        onSubmit={onSubmit}
        className="relative w-96 rounded-2xl border border-line bg-panel/90 p-8 shadow-2xl backdrop-blur"
      >
        <div className="mb-6 flex items-center gap-2">
          <Rocket className="text-brand" />
          <h1 className="font-display text-2xl font-bold">Đăng nhập</h1>
        </div>
        <label className="mb-1 block text-xs font-semibold text-muted uppercase">Email</label>
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="ban@vidu.com"
          className="mb-4 w-full rounded-lg border border-line bg-bg px-3 py-2.5 outline-none focus:border-brand"
        />
        <label className="mb-1 block text-xs font-semibold text-muted uppercase">Mật khẩu</label>
        <input
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="mb-6 w-full rounded-lg border border-line bg-bg px-3 py-2.5 outline-none focus:border-brand"
        />
        <button
          type="submit"
          className="w-full rounded-lg bg-brand py-3 font-bold tracking-wide text-white hover:bg-brand-hover"
        >
          ĐĂNG NHẬP
        </button>
        <p className="mt-4 text-center text-xs text-muted">
          Chế độ phát triển: đăng nhập giả, mọi email đều được chấp nhận.
        </p>
      </form>
    </div>
  )
}
