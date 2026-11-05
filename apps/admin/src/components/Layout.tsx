import { Gamepad2, LogOut, MonitorDown, Newspaper } from 'lucide-react'
import { NavLink, Outlet } from 'react-router-dom'
import { useAuth } from '../lib/auth'
import { supabase } from '../lib/supabase'
import { Logo } from './Logo'

const NAV = [
  { to: '/news', label: 'News', icon: Newspaper },
  { to: '/games', label: 'Games', icon: Gamepad2 },
  { to: '/launcher', label: 'Launcher', icon: MonitorDown }
]

export function Layout(): React.JSX.Element {
  const { session } = useAuth()
  const meta = session?.user.user_metadata as { avatar_url?: string; full_name?: string } | undefined

  return (
    <div className="flex min-h-screen">
      <aside className="sticky top-0 flex h-screen w-56 shrink-0 flex-col border-r border-line bg-panel">
        <div className="flex items-center gap-2 px-5 py-5 text-sm font-semibold tracking-[0.2em]">
          <Logo />
          OROSTRIDE <span className="tracking-normal text-muted">CMS</span>
        </div>
        <nav className="flex flex-col gap-1 px-3">
          {NAV.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                  isActive ? 'bg-brand/15 text-white shadow-[inset_3px_0_0_var(--color-brand)]' : 'text-muted hover:bg-white/5 hover:text-white'
                }`
              }
            >
              <Icon size={18} />
              {label}
            </NavLink>
          ))}
        </nav>
        <div className="mt-auto flex items-center gap-3 border-t border-line p-3">
          {meta?.avatar_url ? (
            <img src={meta.avatar_url} alt="" referrerPolicy="no-referrer" className="size-8 rounded-full" />
          ) : (
            <div className="grid size-8 place-items-center rounded-full bg-brand/20 text-xs font-bold text-brand">A</div>
          )}
          <div className="min-w-0 flex-1">
            <div className="truncate text-sm font-semibold">{meta?.full_name ?? 'Admin'}</div>
            <div className="truncate text-xs text-muted">{session?.user.email}</div>
          </div>
          <button
            title="Sign out"
            onClick={() => void supabase.auth.signOut()}
            className="rounded-md p-2 text-muted hover:bg-white/5 hover:text-white"
          >
            <LogOut size={16} />
          </button>
        </div>
      </aside>
      <main className="min-w-0 flex-1">
        <Outlet />
      </main>
    </div>
  )
}
