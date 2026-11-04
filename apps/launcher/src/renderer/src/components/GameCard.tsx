import { Link } from 'react-router-dom'
import { Loader2, Pause, Play } from 'lucide-react'
import type { GameInfo, InstallState } from '@shared/catalog'
import { formatBytes } from '../lib/format'
import { isBusy, statusLabel } from '../lib/installStatus'
import { useGameAction } from '../lib/useGameAction'
import { GameArt } from './GameArt'

/**
 * Thẻ game kiểu Epic/Steam: ảnh bìa dọc 3:4. Di chuột vào hiện nút hành động (Tải / Chơi / Cập nhật);
 * đang tải thì thanh tiến trình nằm ngay trên ảnh, kèm nút tạm dừng / tiếp tục.
 */
export function GameCard({ game, state }: { game: GameInfo; state?: InstallState }): React.JSX.Element {
  const action = useGameAction(game, state)
  const status = state?.status ?? 'not-installed'
  const busy = isBusy(status)
  const pct = Math.floor((state?.progress ?? 0) * 100)
  const api = window.launcher.install

  const subtitle = busy
    ? `${statusLabel(state)} · ${pct}%`
    : status === 'update-available'
      ? `Có bản v${state?.latestVersion}`
      : status === 'running'
        ? 'Đang chạy'
        : status === 'error'
          ? 'Lỗi — bấm Thử lại'
          : state?.installedVersion
            ? `Đã cài · v${state.installedVersion}`
            : game.latestVersion
              ? `${game.sizeBytes ? formatBytes(game.sizeBytes) : `v${game.latestVersion}`}`
              : 'Sắp ra mắt'

  return (
    <div className="group flex flex-col gap-2">
      <Link
        to={`/games/${game.id}`}
        className="relative block aspect-[3/4] overflow-hidden rounded-xl border border-line bg-panel transition duration-200 group-hover:-translate-y-1 group-hover:border-white/25 group-hover:shadow-xl group-hover:shadow-black/40"
      >
        <GameArt game={game} variant="cover" className="absolute inset-0 size-full transition-transform duration-300 group-hover:scale-105" />

        {/* Nhãn trạng thái góc trên */}
        {(status === 'update-available' || status === 'running' || status === 'error') && (
          <span
            className={`absolute top-2 left-2 rounded-full px-2 py-0.5 text-[11px] font-semibold backdrop-blur ${
              status === 'update-available'
                ? 'bg-brand/90 text-white'
                : status === 'running'
                  ? 'bg-sky-500/90 text-white'
                  : 'bg-red-500/90 text-white'
            }`}
          >
            {status === 'update-available' ? 'Cập nhật' : status === 'running' ? 'Đang chạy' : 'Lỗi'}
          </span>
        )}

        {/* Nút hành động khi di chuột (hoặc luôn hiện khi đang tải) */}
        {busy ? (
          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 to-transparent p-3 pt-10">
            <div className="mb-2 flex items-center justify-between text-xs">
              <span className="font-semibold">{pct}%</span>
              <button
                aria-label={status === 'paused' ? 'Tiếp tục' : 'Tạm dừng'}
                title={status === 'paused' ? 'Tiếp tục' : 'Tạm dừng'}
                onClick={(e) => {
                  e.preventDefault()
                  void (status === 'paused' ? api.start(game.id) : api.pause(game.id))
                }}
                className="grid size-7 place-items-center rounded-md bg-white/15 hover:bg-white/30"
              >
                {status === 'paused' ? <Play size={13} fill="currentColor" /> : <Pause size={13} fill="currentColor" />}
              </button>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-white/20">
              <div className={`h-full ${status === 'paused' ? 'bg-white/50' : 'bg-brand'}`} style={{ width: `${pct}%` }} />
            </div>
          </div>
        ) : (
          action.run && (
            <div className="absolute inset-x-0 bottom-0 translate-y-2 bg-gradient-to-t from-black/90 to-transparent p-3 pt-12 opacity-0 transition duration-200 group-hover:translate-y-0 group-hover:opacity-100 focus-within:translate-y-0 focus-within:opacity-100">
              <button
                onClick={(e) => {
                  e.preventDefault()
                  void action.run?.()
                }}
                disabled={action.pending}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-brand py-2 text-sm font-bold tracking-wide text-white hover:bg-brand-hover disabled:opacity-70"
              >
                {action.pending ? (
                  <Loader2 size={15} className="animate-spin" />
                ) : (
                  <action.Icon size={15} fill={status === 'installed' ? 'currentColor' : 'none'} />
                )}
                {action.label}
              </button>
            </div>
          )
        )}
      </Link>
      <div className="min-w-0 px-0.5">
        <Link to={`/games/${game.id}`} className="block truncate font-semibold hover:underline">
          {game.title}
        </Link>
        <div className={`truncate text-xs ${status === 'update-available' ? 'text-brand' : status === 'error' ? 'text-red-300' : 'text-muted'}`}>
          {subtitle}
        </div>
        {action.error && status !== 'error' && <div className="mt-1 text-xs text-red-300">{action.error}</div>}
      </div>
    </div>
  )
}
