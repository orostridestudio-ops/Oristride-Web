import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import { AlertTriangle, Download, FolderOpen, HardDrive, Loader2, X } from 'lucide-react'
import type { GameInfo } from '@shared/catalog'
import type { InstallPlan } from '@shared/ipc'
import { formatBytes } from '../lib/format'
import { GameArt } from '../components/GameArt'

interface Ctx {
  /** Mở hộp thoại cài đặt cho game chưa cài. Resolve khi đã bắt đầu tải (true) hoặc bị huỷ (false). */
  openInstall(game: GameInfo): Promise<boolean>
}

const InstallDialogContext = createContext<Ctx | null>(null)

/**
 * Hộp thoại "Cài đặt game" trước lần tải đầu tiên — giống Epic / Riot:
 * chọn thư mục, xem dung lượng cần và còn trống, tuỳ chọn tạo shortcut ngoài Desktop.
 */
export function InstallDialogProvider({ children }: { children: ReactNode }): React.JSX.Element {
  const [game, setGame] = useState<GameInfo | null>(null)
  const [resolver, setResolver] = useState<((v: boolean) => void) | null>(null)

  const openInstall = useCallback((g: GameInfo) => {
    return new Promise<boolean>((resolve) => {
      setGame(g)
      setResolver(() => resolve)
    })
  }, [])

  const close = (started: boolean): void => {
    resolver?.(started)
    setGame(null)
    setResolver(null)
  }

  return (
    <InstallDialogContext.Provider value={{ openInstall }}>
      {children}
      {game && <InstallDialog game={game} onClose={close} />}
    </InstallDialogContext.Provider>
  )
}

export function useInstallDialog(): Ctx {
  const ctx = useContext(InstallDialogContext)
  if (!ctx) throw new Error('useInstallDialog must be used inside <InstallDialogProvider>')
  return ctx
}

function InstallDialog({ game, onClose }: { game: GameInfo; onClose(started: boolean): void }): React.JSX.Element {
  const api = window.launcher.install
  const [plan, setPlan] = useState<InstallPlan | null>(null)
  const [root, setRoot] = useState<string | undefined>(undefined)
  const [shortcut, setShortcut] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    setPlan(null)
    void api.prepare(game.id, root).then(setPlan)
  }, [game.id, root, api])

  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape' && !busy) onClose(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [busy, onClose])

  const notEnough = plan?.requiredBytes != null && plan.freeBytes != null && plan.freeBytes < plan.requiredBytes * 1.05

  const install = async (): Promise<void> => {
    if (!plan) return
    setBusy(true)
    setError(null)
    const r = await api.start(game.id, { installRoot: plan.installRoot, desktopShortcut: shortcut })
    setBusy(false)
    if (r.ok) onClose(true)
    else setError(r.error)
  }

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-black/60 p-6 backdrop-blur-sm"
      onMouseDown={(e) => e.target === e.currentTarget && !busy && onClose(false)}
    >
      <div role="dialog" aria-modal="true" className="w-[520px] overflow-hidden rounded-2xl border border-line bg-panel shadow-2xl">
        <div className="relative h-28">
          <GameArt game={game} variant="banner" className="absolute inset-0 size-full" />
          <div className="absolute inset-0 bg-gradient-to-t from-panel to-transparent" />
          <button
            onClick={() => onClose(false)}
            aria-label="Close install dialog"
            className="scheme-dark absolute top-3 right-3 grid size-8 place-items-center rounded-full bg-black/40 hover:bg-black/60"
          >
            <X size={16} />
          </button>
          <div className="absolute bottom-3 left-6">
            <div className="text-xs font-semibold tracking-wide text-muted uppercase">Install</div>
            <div className="font-display text-2xl font-bold">{game.title}</div>
          </div>
        </div>

        <div className="flex flex-col gap-5 p-6">
          <div>
            <div className="mb-1.5 text-xs font-semibold text-muted uppercase">Install location</div>
            <div className="flex gap-2">
              <div
                className="flex min-w-0 flex-1 items-center gap-2 rounded-lg border border-line bg-bg px-3 py-2 text-sm"
                title={plan?.installPath}
              >
                <FolderOpen size={16} className="shrink-0 text-muted" />
                <span className="truncate">{plan?.installPath ?? '…'}</span>
              </div>
              <button
                onClick={() => void api.chooseFolder(plan?.installRoot ?? '').then((p) => p && setRoot(p))}
                disabled={busy}
                className="rounded-lg bg-fg/10 px-4 text-sm hover:bg-fg/20"
              >
                Change…
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Stat label="Download size" value={plan ? (plan.requiredBytes != null ? formatBytes(plan.requiredBytes) : '—') : '…'} />
            <Stat
              label="Free space on drive"
              value={plan ? (plan.freeBytes != null ? formatBytes(plan.freeBytes) : '—') : '…'}
              warn={notEnough}
              icon={<HardDrive size={14} />}
            />
          </div>

          {notEnough && (
            <div className="flex gap-2 rounded-lg bg-red-500/15 px-3 py-2 text-sm text-red-300">
              <AlertTriangle size={16} className="mt-0.5 shrink-0" />
              Not enough free space. Choose a folder on another drive or free up some space.
            </div>
          )}

          <label className="flex cursor-pointer items-center gap-3 text-sm">
            <input
              type="checkbox"
              checked={shortcut}
              onChange={(e) => setShortcut(e.target.checked)}
              className="size-4 accent-[var(--color-brand)]"
            />
            Create desktop shortcut
          </label>

          {error && <div className="rounded-lg bg-red-500/15 px-3 py-2 text-sm text-red-300">{error}</div>}

          <div className="flex justify-end gap-2 pt-1">
            <button onClick={() => onClose(false)} disabled={busy} className="rounded-lg px-4 py-2.5 text-sm text-muted hover:text-fg">
              Cancel
            </button>
            <button
              onClick={() => void install()}
              disabled={!plan || busy || notEnough}
              className="flex items-center gap-2 rounded-lg bg-brand px-6 py-2.5 text-sm font-bold tracking-wide text-on-brand hover:bg-brand-hover disabled:opacity-50"
            >
              {busy ? <Loader2 size={16} className="animate-spin" /> : <Download size={16} />}
              INSTALL
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

function Stat({ label, value, warn, icon }: { label: string; value: string; warn?: boolean; icon?: ReactNode }): React.JSX.Element {
  return (
    <div className="rounded-lg border border-line bg-bg px-3 py-2">
      <div className="flex items-center gap-1.5 text-xs text-muted">
        {icon}
        {label}
      </div>
      <div className={`font-semibold ${warn ? 'text-red-300' : ''}`}>{value}</div>
    </div>
  )
}
