import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { NavLink, useLocation } from 'react-router-dom'
import { Coffee, Gamepad2, LayoutGrid, Newspaper, PanelLeftClose, PanelLeftOpen, Power, RefreshCw, Settings } from 'lucide-react'
import type { GameInfo, InstallState } from '@shared/catalog'
import type { LauncherUpdate } from '@shared/ipc'
import { useCatalog } from '../state/catalog'
import { isBusy, statusLabel } from '../lib/installStatus'
import { isInLibrary, sortByRecent } from '../lib/recent'
import { SUPPORT_URL } from '../lib/links'
import { GameArt } from './GameArt'
import { Logo } from './Logo'

/** Cột trái đang mở rộng (hiện chữ) hay thu gọn (chỉ biểu tượng). Nhớ trên máy cho lần mở sau. */
const OPEN_KEY = 'oro:railOpen'
const RailOpen = createContext(false)

function loadOpen(): boolean {
  try {
    return localStorage.getItem(OPEN_KEY) === '1'
  } catch {
    return false
  }
}

/**
 * Cột trái của launcher: Games · Library · News, rồi các game trong Library (đã cài / yêu thích;
 * game vừa chơi ở trên cùng — bấm là tới thẳng nút Play). Dưới: cập nhật launcher, Ko-fi, Cài đặt, thoát,
 * và nút mở rộng / thu gọn cột (mở rộng thì hiện tên từng mục, không cần di chuột mới biết).
 */
export function Rail(): React.JSX.Element {
  const { games, installs, favorites } = useCatalog()
  const [open, setOpen] = useState(loadOpen)
  const mine = sortByRecent(
    games.filter((g) => isInLibrary(g, installs[g.id], favorites)),
    installs
  )

  const toggle = (): void => {
    const next = !open
    setOpen(next)
    try {
      localStorage.setItem(OPEN_KEY, next ? '1' : '0')
    } catch {
      /* bỏ qua */
    }
  }

  const col = open ? 'items-stretch px-3' : 'items-center'

  return (
    <RailOpen.Provider value={open}>
      <nav
        className={`drag flex shrink-0 flex-col border-r border-fg/5 bg-rail py-3 transition-[width] duration-200 ${
          open ? 'w-[232px]' : 'w-[76px]'
        }`}
      >
        <div className={`flex flex-col ${col}`}>
          <NavLink
            to="/"
            aria-label="Home"
            className={`no-drag mb-3 flex h-11 items-center rounded-2xl transition hover:bg-fg/5 ${
              open ? 'gap-3 px-3' : 'w-11 justify-center'
            }`}
          >
            <Logo size={26} />
            {open && <span className="font-display text-sm font-bold tracking-[0.2em]">OROSTRIDE</span>}
          </NavLink>
        </div>

        <div className={`no-drag flex flex-col gap-1.5 ${col}`}>
          <RailLink to="/store" label="Games" sub="Every game we've made" icon={<Gamepad2 size={20} />} />
          <RailLink to="/library" label="Library" sub="Installed and favorite games" icon={<LayoutGrid size={20} />} />
          <RailLink to="/news" label="News" icon={<Newspaper size={20} />} />
        </div>

        <div className={`my-3 h-px bg-fg/10 ${open ? 'mx-6' : 'mx-auto w-8'}`} />
        {open && mine.length > 0 && (
          <div className="mb-1 px-6 text-[11px] font-semibold tracking-[0.18em] text-muted uppercase">Your games</div>
        )}

        <div className={`no-drag no-scrollbar flex min-h-0 w-full flex-1 flex-col gap-2.5 overflow-y-auto py-1 ${col}`}>
          {mine.map((g) => (
            <GameIcon key={g.id} game={g} state={installs[g.id]} />
          ))}
          {mine.length === 0 && (
            <Tip label="Your games show up here" sub="Install a game or mark it as a favorite">
              <NavLink
                to="/store"
                className={`flex items-center rounded-2xl border border-dashed border-fg/15 text-muted hover:border-brand hover:text-brand ${
                  open ? 'gap-3 px-3 py-2.5 text-xs leading-snug' : 'size-12 justify-center'
                }`}
              >
                <Gamepad2 size={18} className="shrink-0" />
                {open && <span>Install a game or tap ♥ to keep it here</span>}
              </NavLink>
            </Tip>
          )}
        </div>

        <div className={`no-drag mt-3 flex flex-col gap-1.5 ${col}`}>
          <LauncherUpdateButton />
          <RailButton label="Support us on Ko-fi" sub="Opens in your browser" icon={<Coffee size={19} />} href={SUPPORT_URL} brand />
          <RailLink to="/settings" label="Settings" icon={<Settings size={20} />} />
          <RailButton label="Quit launcher" icon={<Power size={19} />} onClick={() => window.launcher.app.quit()} />
          <RailButton
            label={open ? 'Collapse sidebar' : 'Expand sidebar'}
            sub={open ? undefined : 'Show names next to the icons'}
            icon={open ? <PanelLeftClose size={19} /> : <PanelLeftOpen size={19} />}
            onClick={toggle}
          />
        </div>
      </nav>
    </RailOpen.Provider>
  )
}

// ---------- Tooltip ----------

/** Nhãn hiện bên phải khi di chuột (vị trí cố định nên không bị cột cuộn cắt mất). Cột mở rộng thì không cần. */
function Tip({ label, sub, children }: { label: string; sub?: string; children: ReactNode }): React.JSX.Element {
  const open = useContext(RailOpen)
  const ref = useRef<HTMLDivElement>(null)
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null)
  if (open) return <>{children}</>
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
          className="pointer-events-none fixed z-50 -translate-y-1/2 rounded-lg border border-fg/10 bg-panel-2 px-3 py-1.5 shadow-xl shadow-black/50"
        >
          <div className="text-sm font-semibold whitespace-nowrap">{label}</div>
          {sub && <div className="text-xs whitespace-nowrap text-muted">{sub}</div>}
        </div>
      )}
    </div>
  )
}

/** Khung chung của một mục: thu gọn = ô vuông 44px; mở rộng = cả hàng, biểu tượng + chữ. */
function itemShape(open: boolean): string {
  return open ? 'flex h-11 w-full items-center gap-3 rounded-2xl px-3 text-sm font-semibold' : 'grid size-11 place-items-center rounded-2xl'
}

function RailLink({ to, label, sub, icon }: { to: string; label: string; sub?: string; icon: ReactNode }): React.JSX.Element {
  const open = useContext(RailOpen)
  return (
    <Tip label={label} sub={sub}>
      <NavLink
        to={to}
        aria-label={label}
        className={({ isActive }) =>
          `${itemShape(open)} transition ${isActive ? 'bg-brand/15 text-brand' : 'text-muted hover:bg-fg/5 hover:text-fg'}`
        }
      >
        {icon}
        {open && <span className="truncate">{label}</span>}
      </NavLink>
    </Tip>
  )
}

function RailButton({
  label,
  sub,
  icon,
  onClick,
  href,
  brand = false
}: {
  label: string
  sub?: string
  icon: ReactNode
  onClick?: () => void
  /** Có thì là link mở trình duyệt. */
  href?: string
  /** Di chuột thì đổi sang màu thương hiệu (Ko-fi). */
  brand?: boolean
}): React.JSX.Element {
  const open = useContext(RailOpen)
  const cls = `${itemShape(open)} text-muted transition ${brand ? 'hover:bg-brand/10 hover:text-brand' : 'hover:bg-fg/5 hover:text-fg'}`
  const body = (
    <>
      {icon}
      {open && <span className="truncate">{label}</span>}
    </>
  )
  return (
    <Tip label={label} sub={sub}>
      {href ? (
        <a href={href} target="_blank" rel="noopener" aria-label={label} className={cls}>
          {body}
        </a>
      ) : (
        <button onClick={onClick} aria-label={label} className={cls}>
          {body}
        </button>
      )}
    </Tip>
  )
}

// ---------- Biểu tượng game ----------

function GameIcon({ game, state }: { game: GameInfo; state?: InstallState }): React.JSX.Element {
  const open = useContext(RailOpen)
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
      <NavLink
        to={`/games/${game.id}`}
        aria-label={game.title}
        className={`group relative flex items-center ${open ? `gap-3 rounded-2xl p-1.5 pr-3 ${active ? 'bg-fg/5' : 'hover:bg-fg/5'}` : ''}`}
      >
        {/* vạch đỏ bên trái khi đang mở game này */}
        <span
          className={`absolute top-1/2 w-1 -translate-y-1/2 rounded-r-full bg-brand transition-all ${open ? '-left-3' : '-left-[14px]'} ${
            active ? 'h-8' : 'h-0 group-hover:h-3'
          }`}
        />
        <span className="relative block shrink-0">
          <GameArt
            game={game}
            variant="icon"
            // Icon luôn rõ màu (chưa cài thì ghi "Not installed"; game đang mở đã có viền đỏ).
            // Đang tải: vòng tiến trình thay cho viền "đang mở", và giữ nguyên góc bo để vòng ôm khít icon.
            className={`size-12 rounded-2xl transition-all ${
              busy ? '' : active ? 'ring-2 ring-brand ring-offset-2 ring-offset-rail' : 'group-hover:rounded-xl'
            }`}
          />
          {busy && <ProgressRing pct={pct} paused={state?.status === 'paused'} />}
          {!busy && state?.status === 'update-available' && <Dot className="bg-brand" />}
          {state?.status === 'running' && <Dot className="bg-emerald-400" />}
        </span>
        {open && (
          <span className="min-w-0">
            <span className="block truncate text-sm font-semibold">{game.title}</span>
            {sub && (
              <span className={`block truncate text-xs ${state?.status === 'update-available' ? 'text-brand' : 'text-muted'}`}>{sub}</span>
            )}
          </span>
        )}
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
      <path d={d} fill="none" strokeWidth="3" className="stroke-fg/15" />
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
  const open = useContext(RailOpen)
  const [u, setU] = useState<LauncherUpdate>({ status: 'idle' })
  useEffect(() => {
    void window.launcher.app.updateState().then(setU)
    return window.launcher.app.onUpdateChanged(setU)
  }, [])
  if (u.status === 'downloading') {
    const pct = `${Math.floor((u.progress ?? 0) * 100)}%`
    return (
      <Tip label="Downloading launcher update" sub={`Version ${u.version ?? ''} · ${pct}`}>
        <div className={`${itemShape(open)} text-muted`}>
          <RefreshCw size={18} className="animate-spin [animation-duration:3s]" />
          {open && <span className="truncate text-xs font-medium">Updating launcher · {pct}</span>}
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
        className={`relative ${itemShape(open)} bg-emerald-500/15 text-emerald-300 transition hover:bg-emerald-500/25`}
      >
        <RefreshCw size={19} />
        {open && <span className="truncate">Restart to update</span>}
        <span className="absolute top-1.5 right-1.5 size-2 animate-pulse rounded-full bg-emerald-400" />
      </button>
    </Tip>
  )
}
