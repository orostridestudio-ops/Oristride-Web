import { useState } from 'react'
import { Loader2, Pause, Play, X } from 'lucide-react'
import type { GameInfo, InstallState } from '@shared/catalog'
import type { ActionResult } from '@shared/ipc'
import { formatBytes, formatDuration } from '../lib/format'
import { isBusy, statusLabel } from '../lib/installStatus'
import { useGameAction } from '../lib/useGameAction'

/**
 * Nút hành động chính của một game: GET / INSTALL / UPDATE / PLAY, hoặc thanh tiến trình
 * kèm tạm dừng · tiếp tục · huỷ khi đang tải.
 */
export function PlayButton({
  game,
  state,
  size = 'lg'
}: {
  game: GameInfo
  state?: InstallState
  size?: 'lg' | 'md'
}): React.JSX.Element {
  const action = useGameAction(game, state)
  const status = state?.status ?? 'not-installed'
  const sizing = size === 'lg' ? 'h-14 min-w-56 px-8 text-lg' : 'h-11 min-w-40 px-5 text-sm'

  if (isBusy(status) && state) return <ProgressPanel gameId={game.id} state={state} large={size === 'lg'} />

  const { label, Icon, run, pending, error, passive } = action
  return (
    <div className="flex max-w-80 flex-col items-stretch gap-2">
      <button
        onClick={run ? () => void run() : undefined}
        disabled={pending || !run}
        className={`inline-flex items-center justify-center gap-3 rounded-xl font-display font-bold tracking-wider shadow-lg transition ${sizing} ${
          passive
            ? 'cursor-default bg-white/10 text-white shadow-none'
            : 'bg-brand text-on-brand shadow-brand/25 hover:-translate-y-0.5 hover:bg-brand-hover active:translate-y-0 disabled:translate-y-0 disabled:opacity-70'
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
      {!game.owned && !game.isFree && !state?.installedVersion && (
        <span className="text-center text-xs text-white/60">Purchases are coming soon.</span>
      )}
      {error && <span className="rounded-lg bg-red-500/15 px-3 py-2 text-xs text-red-300">{error}</span>}
    </div>
  )
}

function ProgressPanel({ gameId, state, large }: { gameId: string; state: InstallState; large: boolean }): React.JSX.Element {
  const api = window.launcher.install
  const [error, setError] = useState<string | null>(null)
  const act = (fn: () => Promise<ActionResult>) => async (): Promise<void> => {
    setError(null)
    const r = await fn()
    if (!r.ok) setError(r.error)
  }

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
            {eta !== null && eta > 0 ? ` · ${formatDuration(eta)} left` : ''}
          </div>
        </div>
        <div className="flex shrink-0 gap-1">
          {paused ? (
            <IconButton label="Resume" onClick={act(() => api.start(gameId))}>
              <Play size={16} fill="currentColor" />
            </IconButton>
          ) : (
            <IconButton label="Pause" onClick={act(() => api.pause(gameId))} disabled={!canPause}>
              <Pause size={16} fill="currentColor" />
            </IconButton>
          )}
          <IconButton label="Cancel" onClick={act(() => api.cancel(gameId))} disabled={state.status === 'installing'}>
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
