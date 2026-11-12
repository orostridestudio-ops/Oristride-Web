import { Link } from 'react-router-dom'
import { Loader2 } from 'lucide-react'
import type { GameInfo, InstallState } from '@shared/catalog'
import { isBusy } from '../lib/installStatus'
import { useGameAction } from '../lib/useGameAction'

/** Nút nhỏ trên thẻ: Play / Install / Update…; đang tải thì bấm để mở trang game (có tạm dừng / huỷ). */
export function QuickAction({ game, state }: { game: GameInfo; state?: InstallState }): React.JSX.Element | null {
  const action = useGameAction(game, state)
  if (isBusy(state?.status)) {
    return (
      <Link to={`/games/${game.id}`} className="rounded-lg bg-black/50 px-3 py-1.5 text-xs font-semibold backdrop-blur hover:bg-black/70">
        View
      </Link>
    )
  }
  const { label, Icon, run, pending, passive } = action
  if (!run && !passive) return null
  // Trạng thái không bấm được (Coming soon, Running): nhãn nhỏ, không chiếm chỗ của tên game trên thẻ.
  if (passive) {
    return (
      <span className="inline-block rounded-md bg-black/55 px-2 py-1 text-[10px] font-bold tracking-wider whitespace-nowrap text-fg/80 uppercase backdrop-blur">
        {label}
      </span>
    )
  }
  return (
    <button
      onClick={run ? () => void run() : undefined}
      disabled={pending || !run}
      title={action.error ?? undefined}
      className="inline-flex items-center gap-1.5 rounded-lg bg-brand px-3.5 py-2 text-xs font-bold tracking-wider whitespace-nowrap text-on-brand transition hover:bg-brand-hover"
    >
      {pending ? (
        <Loader2 size={14} className="animate-spin" />
      ) : (
        <Icon size={14} fill={state?.status === 'installed' ? 'currentColor' : 'none'} />
      )}
      {label}
    </button>
  )
}
