import { Home, Library, LogOut, Newspaper, Settings } from 'lucide-react'
import { NavLink } from 'react-router-dom'
import { useAuth } from '../state/auth'

const NAV = [
  { to: '/', label: 'Trang chủ', icon: Home, end: true },
  { to: '/library', label: 'Thư viện', icon: Library },
  { to: '/news', label: 'Tin tức', icon: Newspaper },
  { to: '/settings', label: 'Cài đặt', icon: Settings }
]

export function Sidebar(): React.JSX.Element {
  const { user, signOut } = useAuth()

  return (
    <aside className="flex w-60 shrink-0 flex-col border-r border-line bg-panel">
      <nav className="flex flex-col gap-1 p-3">
        {NAV.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) =>
              `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                isActive
                  ? 'bg-brand/15 text-white shadow-[inset_3px_0_0_var(--color-brand)]'
                  : 'text-muted hover:bg-white/5 hover:text-white'
              }`
            }
          >
            <Icon size={18} />
            {label}
          </NavLink>
        ))}
      </nav>

      <div className="mt-auto flex items-center gap-3 border-t border-line p-3">
        <div className="grid size-9 place-items-center rounded-full bg-brand/20 text-sm font-bold text-brand uppercase">
          {user?.displayName.slice(0, 1)}
        </div>
        <div className="min-w-0 flex-1">
          <div className="truncate text-sm font-semibold">{user?.displayName}</div>
          <div className="flex items-center gap-1.5 text-xs text-muted">
            <span className="size-1.5 rounded-full bg-green-500" />
            Trực tuyến
          </div>
        </div>
        <button
          onClick={signOut}
          title="Đăng xuất"
          aria-label="Đăng xuất"
          className="rounded-md p-2 text-muted hover:bg-white/5 hover:text-white"
        >
          <LogOut size={16} />
        </button>
      </div>
    </aside>
  )
}
