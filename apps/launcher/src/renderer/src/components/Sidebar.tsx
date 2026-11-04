import { useEffect, useRef, useState } from 'react'
import { ChevronUp, Home, Library, LogOut, Newspaper, Power, Settings } from 'lucide-react'
import { NavLink, useNavigate } from 'react-router-dom'
import { useAuth } from '../state/auth'
import { useCatalog } from '../state/catalog'
import { isBusy, statusLabel } from '../lib/installStatus'
import { GameArt } from './GameArt'

const NAV = [
  { to: '/', label: 'Trang chủ', icon: Home, end: true },
  { to: '/library', label: 'Thư viện', icon: Library },
  { to: '/news', label: 'Tin tức', icon: Newspaper },
  { to: '/settings', label: 'Cài đặt', icon: Settings }
]

/**
 * "Game của bạn": game đã cài hoặc đang tải — bấm một cái là tới trang game (như Battle.net / Riot Client).
 * Đang tải thì hiện % và thanh tiến trình mảnh.
 */
function MyGames(): React.JSX.Element | null {
  const { games, installs } = useCatalog()
  const mine = games.filter((g) => installs[g.id]?.installedVersion || isBusy(installs[g.id]?.status))
  if (mine.length === 0) return null

  return (
    <div className="flex min-h-0 flex-col px-3">
      <div className="px-3 pt-4 pb-2 text-[11px] font-semibold tracking-wider text-muted uppercase">Game của bạn</div>
      <div className="flex min-h-0 flex-col gap-0.5 overflow-y-auto">
        {mine.map((g) => {
          const s = installs[g.id]
          const busy = isBusy(s?.status)
          const pct = Math.floor((s?.progress ?? 0) * 100)
          const note =
            s?.status === 'update-available'
              ? 'Có cập nhật'
              : s?.status === 'running'
                ? 'Đang chạy'
                : s?.status === 'error'
                  ? 'Lỗi'
                  : busy
                    ? `${statusLabel(s)} ${pct}%`
                    : null
          return (
            <NavLink
              key={g.id}
              to={`/games/${g.id}`}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-lg px-2 py-1.5 transition-colors ${isActive ? 'bg-white/10' : 'hover:bg-white/5'}`
              }
            >
              <GameArt game={g} variant="cover" className="size-8 shrink-0 rounded-md" />
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm">{g.title}</div>
                {note && (
                  <div
                    className={`truncate text-[11px] ${
                      s?.status === 'update-available' ? 'text-brand' : s?.status === 'error' ? 'text-red-300' : s?.status === 'running' ? 'text-sky-300' : 'text-muted'
                    }`}
                  >
                    {note}
                  </div>
                )}
                {busy && (
                  <div className="mt-1 h-0.5 overflow-hidden rounded-full bg-white/10">
                    <div className={`h-full ${s?.status === 'paused' ? 'bg-white/40' : 'bg-brand'}`} style={{ width: `${pct}%` }} />
                  </div>
                )}
              </div>
              {s?.status === 'update-available' && <span className="size-2 shrink-0 rounded-full bg-brand" />}
            </NavLink>
          )
        })}
      </div>
    </div>
  )
}

/** Menu tài khoản: bấm vào avatar. Đăng xuất phải xác nhận để tránh bấm nhầm. */
function AccountMenu(): React.JSX.Element {
  const { user, signOut } = useAuth()
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent): void => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') setOpen(false)
    }
    window.addEventListener('mousedown', onDown)
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('mousedown', onDown)
      window.removeEventListener('keydown', onKey)
    }
  }, [open])

  useEffect(() => {
    if (!open) setConfirming(false)
  }, [open])

  const item = 'flex w-full items-center gap-3 rounded-md px-3 py-2 text-left text-sm transition hover:bg-white/10'

  return (
    <div ref={ref} className="relative border-t border-line p-3">
      {open && (
        <div className="absolute right-3 bottom-full left-3 mb-2 rounded-xl border border-line bg-panel-2 p-1.5 shadow-2xl shadow-black/50">
          <div className="border-b border-line px-3 pt-1.5 pb-2.5">
            <div className="truncate text-sm font-semibold">{user?.displayName}</div>
            <div className="truncate text-xs text-muted">{user?.email}</div>
          </div>
          <div className="pt-1.5">
            <button
              className={item}
              onClick={() => {
                setOpen(false)
                navigate('/settings')
              }}
            >
              <Settings size={16} className="text-muted" /> Cài đặt
            </button>
            {confirming ? (
              <div className="rounded-md bg-red-500/10 p-2">
                <div className="mb-2 px-1 text-xs text-red-200">Đăng xuất khỏi launcher trên máy này?</div>
                <div className="flex gap-1.5">
                  <button
                    onClick={() => void signOut()}
                    className="flex-1 rounded-md bg-red-500/80 py-1.5 text-xs font-semibold text-white hover:bg-red-500"
                  >
                    Đăng xuất
                  </button>
                  <button onClick={() => setConfirming(false)} className="flex-1 rounded-md bg-white/10 py-1.5 text-xs hover:bg-white/20">
                    Huỷ
                  </button>
                </div>
              </div>
            ) : (
              <button className={item} onClick={() => setConfirming(true)}>
                <LogOut size={16} className="text-muted" /> Đăng xuất
              </button>
            )}
            <button className={item} onClick={() => window.launcher.app.quit()}>
              <Power size={16} className="text-muted" /> Thoát launcher
            </button>
          </div>
        </div>
      )}

      <button
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className={`flex w-full items-center gap-3 rounded-lg p-1.5 text-left transition ${open ? 'bg-white/10' : 'hover:bg-white/5'}`}
      >
        {user?.avatarUrl ? (
          <img src={user.avatarUrl} alt="" referrerPolicy="no-referrer" className="size-9 rounded-full object-cover" draggable={false} />
        ) : (
          <div className="grid size-9 place-items-center rounded-full bg-brand/20 text-sm font-bold text-brand uppercase">
            {user?.displayName.slice(0, 1)}
          </div>
        )}
        <div className="min-w-0 flex-1">
          <div className="truncate text-sm font-semibold">{user?.displayName}</div>
          <div className="flex items-center gap-1.5 text-xs text-muted">
            <span className="size-1.5 rounded-full bg-green-500" />
            Trực tuyến
          </div>
        </div>
        <ChevronUp size={16} className={`text-muted transition ${open ? '' : 'rotate-180'}`} />
      </button>
    </div>
  )
}

export function Sidebar(): React.JSX.Element {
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
                isActive ? 'bg-brand/15 text-white shadow-[inset_3px_0_0_var(--color-brand)]' : 'text-muted hover:bg-white/5 hover:text-white'
              }`
            }
          >
            <Icon size={18} />
            {label}
          </NavLink>
        ))}
      </nav>

      <div className="mx-6 h-px bg-line" />
      <MyGames />

      <div className="mt-auto">
        <AccountMenu />
      </div>
    </aside>
  )
}

