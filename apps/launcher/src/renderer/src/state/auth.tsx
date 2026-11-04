import { createContext, useContext, useState, type ReactNode } from 'react'

export interface User {
  id: string
  displayName: string
  email: string
}

interface AuthContextValue {
  user: User | null
  /** MVP: đăng nhập giả, chấp nhận mọi email. Bước sau: Supabase Auth. */
  signIn(email: string): Promise<void>
  signOut(): void
}

const STORAGE_KEY = 'launcher.fakeUser'
const AuthContext = createContext<AuthContextValue | null>(null)

function loadUser(): User | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    return raw ? (JSON.parse(raw) as User) : null
  } catch {
    return null
  }
}

export function AuthProvider({ children }: { children: ReactNode }): React.JSX.Element {
  const [user, setUser] = useState<User | null>(loadUser)

  const signIn = async (email: string): Promise<void> => {
    const fake: User = { id: 'dev-user', email, displayName: email.split('@')[0] || 'Player' }
    localStorage.setItem(STORAGE_KEY, JSON.stringify(fake))
    setUser(fake)
  }

  const signOut = (): void => {
    localStorage.removeItem(STORAGE_KEY)
    setUser(null)
  }

  return <AuthContext.Provider value={{ user, signIn, signOut }}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>')
  return ctx
}
