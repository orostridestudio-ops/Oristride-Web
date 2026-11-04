import { useState } from 'react'
import { Download, Gamepad2, Loader2, Pause, Play, RefreshCw, RotateCcw, X } from 'lucide-react'
import type { InstallState } from '@shared/catalog'
import type { ActionResult } from '@shared/ipc'
import { formatBytes, formatDuration } from '../lib/format'
import { isBusy, statusLabel } from '../lib/installStatus'

/**
 * Nút hành động chính của một game: TẢI VỀ / CẬP NHẬT / CHƠI, hoặc thanh tiến trình
 * kèm tạm dừng · tiếp tục · huỷ khi đang tải.
 */
export function PlayButton({
  gameId,
  state,
  size = 'lg'
}: {
  gameId: string
  state?: InstallState
  size?: 'lg' | 'md'
}): React.JSX.Element {
  const [pending, setPending] = useState(false)
  const [actionError, setActionError] = useState<string | null>(null)
  const api = window.launcher
  const status = state?.status ?? 'not-installed'
  const sizing = size === 'lg' ? 'h-14 min-w-56 px-8 text-lg' : 'h-11 min-w-40 px-5 text-sm'

  const act = async (fn: () => Promise<ActionResult>): Promise<void> => {
    setPending(true)
    setActionError(null)
    try {
      const r = await fn()
      if (!r.ok) setActionError(r.error)
    } finally {
      setPending(false)
    }
  }

  if (isBusy(status) && state) {
    return (
      <ProgressPanel
        state={state}
        large={size === 'lg'}
        onPause={() => act(() => api.install.pause(gameId))}
        onResume={() => act(() => api.install.start(gameId))}
        onCancel={() => act(() => api.install.cancel(gameId))}
        error={actionError}
      />
    )
  }

  const errorText = actionError ?? (status === 'error' ? state?.error : null)

  const config = {
    'not-installed': { label: 'TẢI VỀ', Icon: Download, run: () => api.install.start(gameId) },
    'update-available': { label: 'CẬP NHẬT', Icon: RefreshCw, run: () => api.install.start(gameId) },
    installed: { label: 'CHƠI', Icon: Play, run: () => api.game.play(gameId) },
    running: { label: 'ĐANG CHẠY', Icon: Gamepad2, run: null },
    error: { label: 'THỬ LẠI', Icon: RotateCcw, run: () => api.install.start(gameId) }
  }[status as 'installed'] ?? { label: 'TẢI VỀ', Icon: Download, run: () => api.install.start(gameId) }

  const { label, Icon, run } = config
  const disabled = pending || !run

  return (
    <div className="flex max-w-80 flex-col items-stretch gap-2">
      <button
        onClick={run ? () => act(run) : undefined}
        disabled={disabled}
        className={`inline-flex items-center justify-center gap-3 rounded-xl font-display font-bold tracking-wider text-white shadow-lg transition ${sizing} ${
          status === 'running'
            ? 'cursor-default bg-white/10 shadow-none'
            : 'bg-brand shadow-brand/30 hover:-translate-y-0.5 hover:bg-brand-hover active:translate-y-0 disabled:translate-y-0 disabled:opacity-70'
        }`}
      >
        {pending ? (
          <Loader2 size={size === 'lg' ? 22 : 18} className="animate-spin" />
        ) : (
          <Icon size={size === 'lg' ? 22 : 18} fill={status === 'installed' ? 'currentColor' : 'none'} />
        )}
        {label}
      </button>
      {status === 'update-available' && state?.installedVersion && state.latestVersion && (
        <span className="text-center text-xs text-white/70">
          v{state.installedVersion} → v{state.latestVersion}
        </span>
      )}
      {errorText && <span className="rounded-lg bg-red-500/15 px-3 py-2 text-xs text-red-300">{errorText}</span>}
    </div>
  )
}

function ProgressPanel({
  state,
  large,
  onPause,
  onResume,
  onCancel,
  error
}: {
  state: InstallState
  large: boolean
  onPause(): void
  onResume(): void
  onCancel(): void
  error: string | null
}): React.JSX.Element {
  const pct = Math.floor((state.progress ?? 0) * 100)
  const paused = state.status === 'paused'
  const showBytes = state.status === 'downloading' || (paused && state.bytesTotal)
  const done = state.bytesDone ?? 0
  const total = state.bytesTotal ?? 0
  const eta = state.status === 'downloading' && state.speed ? (total - done) / state.speed : null
  const canPause = state.status === 'downloading' || state.status === 'verifying'

  return (
    <div className={`flex flex-col gap-2 rounded-xl border border-white/10 bg-panel/90 p-4 backdrop-blur ${large ? 'w-96' : 'w-80'}`}>
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="text-sm font-semibold">
            {statusLabel(state)} <span className="text-muted">{pct}%</span>
          </div>
          <div className="truncate text-xs text-muted">
            {showBytes ? `${formatBytes(done)} / ${formatBytes(total)}` : ' '}
            {state.status === 'downloading' && state.speed ? ` · ${formatBytes(state.speed)}/s` : ''}
            {eta !== null && eta > 0 ? ` · còn ${formatDuration(eta)}` : ''}
          </div>
        </div>
        <div className="flex shrink-0 gap-1">
          {paused ? (
            <IconButton label="Tiếp tục" onClick={onResume}>
              <Play size={16} fill="currentColor" />
            </IconButton>
          ) : (
            <IconButton label="Tạm dừng" onClick={onPause} disabled={!canPause}>
              <Pause size={16} fill="currentColor" />
            </IconButton>
          )}
          <IconButton label="Huỷ" onClick={onCancel} disabled={state.status === 'installing'}>
            <X size={16} />
          </IconButton>
        </div>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-white/10">
        <div
          className={`h-full rounded-full transition-[width] duration-200 ${paused ? 'bg-white/40' : 'bg-brand'}`}
          style={{ width: `${pct}%` }}
        />
      </div>
      {error && <span className="text-xs text-red-300">{error}</span>}
    </div>
  )
}

function IconButton(props: {
  label: string
  onClick(): void
  disabled?: boolean
  children: React.ReactNode
}): React.JSX.Element {
  return (
    <button
      title={props.label}
      aria-label={props.label}
      onClick={props.onClick}
      disabled={props.disabled}
      className="grid size-9 place-items-center rounded-lg bg-white/10 text-white transition hover:bg-white/20 disabled:opacity-30"
    >
      {props.children}
    </button>
  )
}
