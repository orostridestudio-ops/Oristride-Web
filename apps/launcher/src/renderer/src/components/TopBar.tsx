import { useEffect, useRef, useState } from 'react'
import { NavLink, useNavigate } from 'react-router-dom'
import { ChevronDown, Download, LogOut, Minus, Power, RefreshCw, Settings, Square, X } from 'lucide-react'
import type { LauncherUpdate } from '@shared/ipc'
import { useAuth } from '../state/auth'
import { useCatalog } from '../state/catalog'
import { useConfirm } from '../state/confirm'
import { formatBytes } from '../lib/format'
import { isBusy } from '../lib/installStatus'
import { Logo } from './Logo'

const TABS = [
  { to: '/', label: 'Store', end: true },
  { to: '/library', label: 'Library' },
  { to: '/news', label: 'News' }
]

/**
 * Thanh trên cùng kiểu Steam: logo · STORE / LIBRARY / NEWS · đang tải · cập nhật launcher ·
 * tài khoản · nút cửa sổ. Cả thanh kéo được để di chuyển cửa sổ (trừ các nút).
 */
export function TopBar(): React.JSX.Element {
  const w = window.launcher.window
  return (
    <header className="drag flex h-14 shrink-0 items-center gap-6 border-b border-line bg-[#090b10] pl-5">
      <div className="flex items-center gap-2 text-sm font-semibold">
        <Logo size={20} />
        <span className="tracking-[0.2em]">OROSTRIDE</span>
      </div>

      <nav className="no-drag flex h-full items-stretch gap-1">
        {TABS.map((t) => (
          <NavLink
            key={t.to}
            to={t.to}
            end={t.end}
            className={({ isActive }) =>
              `relative flex items-center px-4 font-display text-[15px] font-bold tracking-[0.12em] uppercase transition-colors ${
                isActive ? 'text-white after:absolute after:inset-x-3 after:bottom-0 after:h-0.5 after:rounded-full after:bg-brand' : 'text-muted hover:text-white'
              }`
            }
          >
            {t.label}
          </NavLink>
        ))}
      </nav>

      <div className="flex-1" />

      <div className="no-drag flex items-center gap-2">
        <DownloadsIndicator />
        <UpdatePill />
        <AccountMenu />
      </div>

      <div className="no-drag flex h-full">
        <WinButton label="Minimize" onClick={w.minimize}>
          <Minus size={16} />
        </WinButton>
        <WinButton label="Maximize" onClick={w.toggleMaximize}>
          <Square size={12} />
        </WinButton>
        <WinButton label="Close" onClick={w.close} danger>
          <X size={16} />
        </WinButton>
      </div>
    </header>
  )
}

/** Game đang tải: vòng tiến trình + tên; bấm để mở game đó trong Library. */
function DownloadsIndicator(): React.JSX.Element | null {
  const { games, installs } = useCatalog()
  const navigate = useNavigate()
  const busy = games.filter((g) => isBusy(installs[g.id]?.status))
  if (busy.length === 0) return null
  const first = busy[0]!
  const s = installs[first.id]!
  const pct = Math.floor((s.progress ?? 0) * 100)
  const r = 9
  const c = 2 * Math.PI * r
  return (
    <button
      onClick={() => navigate(`/library/${first.id}`)}
      title={busy.map((g) => g.title).join(', ')}
      className="flex items-center gap-2.5 rounded-lg px-3 py-1.5 text-xs hover:bg-white/5"
    >
      <svg width="22" height="22" viewBox="0 0 22 22" className="-rotate-90">
        <circle cx="11" cy="11" r={r} fill="none" stroke="currentColor" strokeOpacity="0.15" strokeWidth="2.5" />
        <circle
          cx="11"
          cy="11"
          r={r}
          fill="none"
          stroke={s.status === 'paused' ? '#8a91a5' : 'var(--color-brand)'}
          strokeWidth="2.5"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - pct / 100)}
          strokeLinecap="round"
        />
      </svg>
      <span className="text-left leading-tight">
        <span className="block font-semibold">
          {busy.length > 1 ? `${busy.length} downloads` : first.title} · {pct}%
        </span>
        <span className="block text-muted">
          {s.status === 'paused' ? 'Paused' : s.status === 'downloading' && s.speed ? `${formatBytes(s.speed)}/s` : 'Working…'}
        </span>
      </span>
    </button>
  )
}

/** Bản launcher mới: đang tải → chấm nhỏ; tải xong → nút "Restart to update". */
function UpdatePill(): React.JSX.Element | null {
  const [u, setU] = useState<LauncherUpdate>({ status: 'idle' })
  useEffect(() => {
    void window.launcher.app.updateState().then(setU)
    return window.launcher.app.onUpdateChanged(setU)
  }, [])
  if (u.status === 'downloading') {
    return (
      <span className="flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs text-muted" title={`Downloading launcher ${u.version}`}>
        <Download size={14} /> {Math.floor((u.progress ?? 0) * 100)}%
      </span>
    )
  }
  if (u.status !== 'ready') return null
  return (
    <button
      onClick={() => window.launcher.app.installUpdate()}
      title={`Orostride Launcher ${u.version} is ready`}
      className="flex items-center gap-1.5 rounded-lg bg-green-500/15 px-3 py-1.5 text-xs font-semibold text-green-300 hover:bg-green-500/25"
    >
      <RefreshCw size={14} /> Restart to update
    </button>
  )
}

function AccountMenu(): React.JSX.Element {
  const { user, signOut } = useAuth()
  const navigate = useNavigate()
  const confirm = useConfirm()
  const [open, setOpen] = useState(false)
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

  const item = 'flex w-full items-center gap-3 rounded-md px-3 py-2 text-left text-sm transition hover:bg-white/10'

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className={`flex items-center gap-2 rounded-lg py-1 pr-2 pl-1 transition ${open ? 'bg-white/10' : 'hover:bg-white/5'}`}
      >
        {user?.avatarUrl ? (
          <img src={user.avatarUrl} alt="" referrerPolicy="no-referrer" className="size-8 rounded-full object-cover" draggable={false} />
        ) : (
          <div className="grid size-8 place-items-center rounded-full bg-brand/20 text-sm font-bold text-brand uppercase">
            {user?.displayName.slice(0, 1)}
          </div>
        )}
        <span className="max-w-32 truncate text-sm font-semibold">{user?.displayName}</span>
        <ChevronDown size={14} className={`text-muted transition ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <div className="absolute top-full right-0 z-40 mt-2 w-64 rounded-xl border border-line bg-panel-2 p-1.5 shadow-2xl shadow-black/60">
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
              <Settings size={16} className="text-muted" /> Settings
            </button>
            <button
              className={item}
              onClick={async () => {
                setOpen(false)
                const yes = await confirm({
                  title: 'Sign out?',
                  message: 'You will need to sign in again to play your games on this PC.',
                  confirmLabel: 'Sign out'
                })
                if (yes) await signOut()
              }}
            >
              <LogOut size={16} className="text-muted" /> Sign out
            </button>
            <button className={item} onClick={() => window.launcher.app.quit()}>
              <Power size={16} className="text-muted" /> Quit launcher
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

function WinButton(props: { label: string; onClick: () => void; danger?: boolean; children: React.ReactNode }): React.JSX.Element {
  return (
    <button
      aria-label={props.label}
      title={props.label}
      onClick={props.onClick}
      className={`grid h-full w-12 place-items-center text-muted transition-colors hover:text-white ${props.danger ? 'hover:bg-red-600' : 'hover:bg-white/10'}`}
    >
      {props.children}
    </button>
  )
}
