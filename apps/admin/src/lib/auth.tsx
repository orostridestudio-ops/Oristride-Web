import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from './supabase'

interface AuthState {
  /** undefined = đang tải */
  session: Session | null | undefined
  /** undefined = đang kiểm tra */
  isAdmin: boolean | undefined
}

const Ctx = createContext<AuthState>({ session: undefined, isAdmin: undefined })

export function AuthProvider({ children }: { children: ReactNode }): React.JSX.Element {
  const [session, setSession] = useState<Session | null | undefined>(undefined)
  const [isAdmin, setIsAdmin] = useState<boolean | undefined>(undefined)

  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => setSession(data.session))
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s))
    return () => data.subscription.unsubscribe()
  }, [])

  // Chỉ kiểm tra lại quyền admin khi ĐỔI NGƯỜI (đăng nhập / đăng xuất / tài khoản khác).
  // Supabase tự làm mới phiên mỗi khi quay lại tab (đối tượng session mới, cùng người dùng): trước đây việc đó
  // làm CMS hiện màn hình chờ và gỡ cả trang đang mở → mất bản build đang upload, bài viết chưa lưu.
  const userId = session?.user.id
  const signedOut = session === null
  useEffect(() => {
    if (!userId) {
      setIsAdmin(signedOut ? false : undefined)
      return
    }
    let alive = true
    setIsAdmin(undefined)
    // is_admin() chạy trên database — đây chỉ để hiển thị; quyền thật do RLS kiểm tra mỗi lần ghi.
    void supabase.rpc('is_admin').then(({ data, error }) => alive && setIsAdmin(!error && data === true))
    return () => {
      alive = false
    }
  }, [userId, signedOut])

  return <Ctx.Provider value={{ session, isAdmin }}>{children}</Ctx.Provider>
}

export const useAuth = (): AuthState => useContext(Ctx)
