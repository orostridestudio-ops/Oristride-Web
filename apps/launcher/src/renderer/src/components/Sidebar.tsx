import { Home, Library, LogOut, Newspaper, Settings } from 'lucide-react'
import { Link, NavLink } from 'react-router-dom'
import { useAuth } from '../state/auth'
import { useCatalog } from '../state/catalog'
import { formatBytes } from '../lib/format'
import { isBusy, statusLabel } from '../lib/installStatus'

const NAV = [
  { to: '/', label: 'Trang chủ', icon: Home, end: true },
  { to: '/library', label: 'Thư viện', icon: Library },
  { to: '/news', label: 'Tin tức', icon: Newspaper },
  { to: '/settings', label: 'Cài đặt', icon: Settings }
]

/** Các game đang tải / kiểm tra, hiện ở đáy thanh bên để theo dõi từ mọi trang. */
function ActiveDownloads(): React.JSX.Element {
  const { games, installs } = useCatalog()
  const busy = games.filter((g) => isBusy(installs[g.id]?.status))
  return (
    <div className="mt-auto flex flex-col gap-2 p-3">
      {busy.map((g) => {
        const s = installs[g.id]!
        const pct = Math.floor((s.progress ?? 0) * 100)
        return (
          <Link
            key={g.id}
            to={`/games/${g.id}`}
            className="rounded-lg border border-line bg-panel-2 p-2.5 text-xs transition hover:border-white/20"
          >
            <div className="mb-1.5 flex justify-between gap-2">
              <span className="truncate font-semibold">{g.title}</span>
              <span className="text-muted">{pct}%</span>
            </div>
            <div className="h-1 overflow-hidden rounded-full bg-white/10">
              <div className={`h-full ${s.status === 'paused' ? 'bg-white/40' : 'bg-brand'}`} style={{ width: `${pct}%` }} />
            </div>
            <div className="mt-1.5 text-muted">
              {statusLabel(s)}
              {s.status === 'downloading' && s.speed ? ` · ${formatBytes(s.speed)}/s` : ''}
            </div>
          </Link>
        )
      })}
    </div>
  )
}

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

      <ActiveDownloads />

      <div className="flex items-center gap-3 border-t border-line p-3">
        {user?.avatarUrl ? (
          <img
            src={user.avatarUrl}
            alt=""
            referrerPolicy="no-referrer"
            className="size-9 rounded-full object-cover"
            draggable={false}
          />
        ) : (
          <div className="grid size-9 place-items-center rounded-full bg-brand/20 text-sm font-bold text-brand uppercase">
            {user?.displayName.slice(0, 1)}
          </div>
        )}
        <div className="min-w-0 flex-1">
          <div className="truncate text-sm font-semibold" title={user?.email}>
            {user?.displayName}
          </div>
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
