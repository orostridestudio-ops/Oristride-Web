import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import type { AuthUser } from '@shared/ipc'

interface AuthContextValue {
  /** undefined = đang khôi phục phiên lúc mở launcher; null = chưa đăng nhập. */
  user: AuthUser | null | undefined
  signOut(): Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

/**
 * Trạng thái đăng nhập lấy từ main process (Supabase Auth). Token không bao giờ đi qua đây —
 * renderer chỉ biết người chơi là ai để hiển thị.
 */
export function AuthProvider({ children }: { children: ReactNode }): React.JSX.Element {
  const [user, setUser] = useState<AuthUser | null | undefined>(undefined)

  useEffect(() => {
    let alive = true
    void window.launcher.auth.getUser().then((u) => alive && setUser(u))
    const off = window.launcher.auth.onUserChanged((u) => setUser(u))
    return () => {
      alive = false
      off()
    }
  }, [])

  const signOut = async (): Promise<void> => {
    await window.launcher.auth.signOut()
    setUser(null)
  }

  return <AuthContext.Provider value={{ user, signOut }}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>')
  return ctx
}
