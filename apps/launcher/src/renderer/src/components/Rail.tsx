import { useEffect, useRef, useState, type ReactNode } from 'react'
import { NavLink, useLocation, useNavigate } from 'react-router-dom'
import { Heart, LayoutGrid, LogOut, Newspaper, Power, RefreshCw, Settings, ShoppingBag } from 'lucide-react'
import type { GameInfo, InstallState } from '@shared/catalog'
import type { LauncherUpdate } from '@shared/ipc'
import { useAuth } from '../state/auth'
import { useCatalog } from '../state/catalog'
import { useConfirm } from '../state/confirm'
import { isBusy, statusLabel } from '../lib/installStatus'
import { isInLibrary, sortByRecent } from '../lib/recent'
import { SUPPORT_URL } from '../lib/links'
import { GameArt } from './GameArt'
import { Logo } from './Logo'

/**
 * Cột trái của launcher: Store · Library · News, rồi biểu tượng các game của người chơi
 * (game vừa chơi ở trên cùng — bấm là tới thẳng nút Play). Dưới: cập nhật launcher, Cài đặt, tài khoản.
 */
export function Rail(): React.JSX.Element {
  const { games, installs } = useCatalog()
  const mine = sortByRecent(
    games.filter((g) => isInLibrary(g, installs[g.id])),
    installs
  )

  return (
    <nav className="drag flex w-[76px] shrink-0 flex-col items-center border-r border-white/5 bg-rail py-3">
      <NavLink to="/" className="no-drag mb-3 grid size-11 place-items-center rounded-2xl transition hover:bg-white/5" aria-label="Home">
        <Logo size={26} />
      </NavLink>

      <div className="no-drag flex flex-col items-center gap-1.5">
        <RailLink to="/store" label="Store" icon={<ShoppingBag size={20} />} />
        <RailLink to="/library" label="Library" sub="All your games" icon={<LayoutGrid size={20} />} />
        <RailLink to="/news" label="News" icon={<Newspaper size={20} />} />
      </div>

      <div className="my-3 h-px w-8 bg-white/10" />

      <div className="no-drag no-scrollbar flex min-h-0 w-full flex-1 flex-col items-center gap-2.5 overflow-y-auto py-1">
        {mine.map((g) => (
          <GameIcon key={g.id} game={g} state={installs[g.id]} />
        ))}
        {mine.length === 0 && (
          <Tip label="Your games show up here" sub="Get one from the Store">
            <NavLink
              to="/store"
              className="grid size-12 place-items-center rounded-2xl border border-dashed border-white/15 text-muted hover:border-brand hover:text-brand"
            >
              <ShoppingBag size={18} />
            </NavLink>
          </Tip>
        )}
      </div>

      <div className="no-drag mt-3 flex flex-col items-center gap-1.5">
        <LauncherUpdateButton />
        <Tip label="Support us on Ko-fi" sub="Opens in your browser">
          <a
            href={SUPPORT_URL}
            target="_blank"
            rel="noopener"
            aria-label="Support us on Ko-fi"
            className="grid size-11 place-items-center rounded-2xl text-muted transition hover:bg-brand/10 hover:text-brand"
          >
            <Heart size={19} />
          </a>
        </Tip>
        <RailLink to="/settings" label="Settings" icon={<Settings size={20} />} />
        <AccountButton />
      </div>
    </nav>
  )
}

// ---------- Tooltip ----------

/** Nhãn hiện bên phải khi di chuột (vị trí cố định nên không bị cột cuộn cắt mất). */
function Tip({ label, sub, children }: { label: string; sub?: string; children: ReactNode }): React.JSX.Element {
  const ref = useRef<HTMLDivElement>(null)
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null)
  const show = (): void => {
    const r = ref.current?.getBoundingClientRect()
    if (r) setPos({ top: r.top + r.height / 2, left: r.right + 12 })
  }
  return (
    <div ref={ref} onMouseEnter={show} onMouseLeave={() => setPos(null)} onMouseDown={() => setPos(null)} className="relative">
      {children}
      {pos && (
        <div
          role="tooltip"
          style={{ top: pos.top, left: pos.left }}
          className="pointer-events-none fixed z-50 -translate-y-1/2 rounded-lg border border-white/10 bg-panel-2 px-3 py-1.5 shadow-xl shadow-black/50"
        >
          <div className="text-sm font-semibold whitespace-nowrap">{label}</div>
          {sub && <div className="text-xs whitespace-nowrap text-muted">{sub}</div>}
        </div>
      )}
    </div>
  )
}

function RailLink({ to, label, sub, icon }: { to: string; label: string; sub?: string; icon: ReactNode }): React.JSX.Element {
  return (
    <Tip label={label} sub={sub}>
      <NavLink
        to={to}
        aria-label={label}
        className={({ isActive }) =>
          `grid size-11 place-items-center rounded-2xl transition ${isActive ? 'bg-brand/15 text-brand' : 'text-muted hover:bg-white/5 hover:text-white'}`
        }
      >
        {icon}
      </NavLink>
    </Tip>
  )
}

// ---------- Biểu tượng game ----------

function GameIcon({ game, state }: { game: GameInfo; state?: InstallState }): React.JSX.Element {
  const { pathname } = useLocation()
  const active = pathname === `/games/${game.id}`
  const busy = isBusy(state?.status)
  const installed = Boolean(state?.installedVersion) || busy
  const pct = Math.floor((state?.progress ?? 0) * 100)
  const sub = busy
    ? `${statusLabel(state)} · ${pct}%`
    : !installed
      ? 'Not installed'
      : state?.status === 'update-available'
        ? 'Update available'
        : state?.status === 'running'
          ? 'Playing now'
          : undefined

  return (
    <Tip label={game.title} sub={sub}>
      <NavLink to={`/games/${game.id}`} aria-label={game.title} className="group relative block">
        {/* vạch vàng bên trái khi đang mở game này */}
        <span
          className={`absolute top-1/2 -left-[14px] w-1 -translate-y-1/2 rounded-r-full bg-brand transition-all ${
            active ? 'h-8' : 'h-0 group-hover:h-3'
          }`}
        />
        <GameArt
          game={game}
          variant="icon"
          className={`size-12 rounded-2xl transition-all ${
            // Đang tải: vòng tiến trình thay cho viền "đang mở", và giữ nguyên góc bo để vòng ôm khít icon.
            busy ? '' : active ? 'ring-2 ring-brand ring-offset-2 ring-offset-rail' : 'group-hover:rounded-xl'
          } ${
            installed ? '' : 'opacity-60 saturate-[.35] group-hover:opacity-90 group-hover:saturate-100'
          }`}
        />
        {busy && <ProgressRing pct={pct} paused={state?.status === 'paused'} />}
        {!busy && state?.status === 'update-available' && <Dot className="bg-brand" />}
        {state?.status === 'running' && <Dot className="bg-emerald-400" />}
      </NavLink>
    </Tip>
  )
}

function Dot({ className }: { className: string }): React.JSX.Element {
  return <span className={`absolute -right-0.5 -bottom-0.5 size-3.5 rounded-full border-[3px] border-rail ${className}`} />
}

/**
 * Vòng tiến trình tải ôm quanh biểu tượng game: cùng hình vuông bo góc với icon (rounded-2xl = 16px),
 * cách đều 1.5px, chạy theo chiều kim đồng hồ từ giữa cạnh trên.
 */
function ProgressRing({ pct, paused }: { pct: number; paused: boolean }): React.JSX.Element {
  // Khung 60×60 (icon 48 nằm giữa, chừa 6px mỗi bên); đường chạy cách mép khung 3px → bo 16 + 3 = 19.
  const d = 'M30 3 H38 A19 19 0 0 1 57 22 V38 A19 19 0 0 1 38 57 H22 A19 19 0 0 1 3 38 V22 A19 19 0 0 1 22 3 Z'
  const len = 4 * 16 + 2 * Math.PI * 19 // 4 cạnh thẳng 16 + 4 góc phần tư bán kính 19
  return (
    <svg className="pointer-events-none absolute -inset-1.5" viewBox="0 0 60 60">
      <path d={d} fill="none" stroke="rgba(255,255,255,0.12)" strokeWidth="3" />
      <path
        d={d}
        fill="none"
        stroke={paused ? '#8f8f9c' : 'var(--color-brand)'}
        strokeWidth="3"
        strokeLinecap="round"
        strokeDasharray={len}
        strokeDashoffset={len * (1 - pct / 100)}
        className="transition-[stroke-dashoffset] duration-300"
        style={{ opacity: pct > 0 ? 1 : 0 }}
      />
    </svg>
  )
}

// ---------- Cập nhật launcher ----------

function LauncherUpdateButton(): React.JSX.Element | null {
  const [u, setU] = useState<LauncherUpdate>({ status: 'idle' })
  useEffect(() => {
    void window.launcher.app.updateState().then(setU)
    return window.launcher.app.onUpdateChanged(setU)
  }, [])
  if (u.status === 'downloading') {
    return (
      <Tip label="Downloading launcher update" sub={`Version ${u.version ?? ''} · ${Math.floor((u.progress ?? 0) * 100)}%`}>
        <div className="grid size-11 place-items-center text-muted">
          <RefreshCw size={18} className="animate-spin [animation-duration:3s]" />
        </div>
      </Tip>
    )
  }
  if (u.status !== 'ready') return null
  return (
    <Tip label="Restart to update" sub={`Orostride Launcher ${u.version} is ready`}>
      <button
        onClick={() => window.launcher.app.installUpdate()}
        aria-label="Restart to update the launcher"
        className="relative grid size-11 place-items-center rounded-2xl bg-emerald-500/15 text-emerald-300 transition hover:bg-emerald-500/25"
      >
        <RefreshCw size={19} />
        <span className="absolute top-1.5 right-1.5 size-2 animate-pulse rounded-full bg-emerald-400" />
      </button>
    </Tip>
  )
}

// ---------- Tài khoản ----------

function AccountButton(): React.JSX.Element {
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
    <div ref={ref} className="relative mt-1">
      <button
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-label="Account"
        className={`grid size-11 place-items-center rounded-2xl transition ${open ? 'bg-white/10' : 'hover:bg-white/5'}`}
      >
        {user?.avatarUrl ? (
          <img src={user.avatarUrl} alt="" referrerPolicy="no-referrer" className="size-9 rounded-full object-cover" draggable={false} />
        ) : (
          <div className="grid size-9 place-items-center rounded-full bg-brand/20 text-sm font-bold text-brand uppercase">
            {user?.displayName.slice(0, 1)}
          </div>
        )}
      </button>

      {open && (
        <div className="absolute bottom-0 left-full z-50 ml-3 w-64 rounded-xl border border-line bg-panel-2 p-1.5 shadow-2xl shadow-black/60">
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
