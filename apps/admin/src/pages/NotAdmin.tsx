import { ShieldAlert } from 'lucide-react'
import { useAuth } from '../lib/auth'
import { supabase } from '../lib/supabase'

export default function NotAdmin(): React.JSX.Element {
  const { session } = useAuth()
  return (
    <div className="grid min-h-screen place-items-center p-6">
      <div className="max-w-md rounded-2xl border border-line bg-panel p-8 text-center">
        <ShieldAlert className="mx-auto mb-3 text-gold" size={40} />
        <h1 className="mb-2 text-xl font-bold">Chưa có quyền admin</h1>
        <p className="mb-4 text-sm text-muted">
          Tài khoản <b className="text-white">{session?.user.email}</b> đã đăng nhập nhưng chưa được cấp quyền quản trị.
          Chạy file <code className="text-gold">supabase/add-admin.sql</code> (đổi email) trong Supabase SQL Editor, rồi tải lại trang.
        </p>
        <div className="flex justify-center gap-2">
          <button onClick={() => location.reload()} className="rounded-lg bg-white/10 px-4 py-2 text-sm hover:bg-white/20">
            Tải lại
          </button>
          <button onClick={() => void supabase.auth.signOut()} className="rounded-lg px-4 py-2 text-sm text-muted hover:text-white">
            Đăng xuất
          </button>
        </div>
      </div>
    </div>
  )
}
