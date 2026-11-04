import { Check } from 'lucide-react'
import type { GameInfo } from '@shared/catalog'
import { formatPrice } from '../lib/format'

/** "Free" / "$9.99" / "In library" */
export function PriceTag({ game, size = 'sm' }: { game: GameInfo; size?: 'sm' | 'lg' }): React.JSX.Element {
  const pad = size === 'lg' ? 'px-3 py-1.5 text-sm' : 'px-2.5 py-1 text-xs'
  if (game.owned) {
    return (
      <span className={`inline-flex items-center gap-1 rounded-md bg-green-500/20 font-semibold text-green-300 ${pad}`}>
        <Check size={size === 'lg' ? 14 : 12} /> In library
      </span>
    )
  }
  return (
    <span className={`inline-block rounded-md font-bold ${pad} ${game.isFree ? 'bg-brand/90 text-white' : 'bg-white/90 text-black'}`}>
      {game.isFree ? 'Free to Play' : formatPrice(game)}
    </span>
  )
}

export function TagChips({ tags, max = 4 }: { tags: string[]; max?: number }): React.JSX.Element | null {
  if (tags.length === 0) return null
  return (
    <div className="flex flex-wrap gap-1.5">
      {tags.slice(0, max).map((t) => (
        <span key={t} className="rounded bg-white/10 px-2 py-0.5 text-[11px] text-white/80">
          {t}
        </span>
      ))}
    </div>
  )
}

/** "Nov 1, 2026" / "Coming soon" / "To be announced" */
export function releaseLabel(game: GameInfo): string {
  if (!game.releaseDate) return 'To be announced'
  const d = new Date(`${game.releaseDate}T00:00:00`)
  const text = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
  return d > new Date() ? `Coming ${text}` : text
}

export function isComingSoon(game: GameInfo): boolean {
  return !game.latestVersion || (!!game.releaseDate && new Date(`${game.releaseDate}T00:00:00`) > new Date())
}

/** Ảnh dùng cho thư viện ảnh: banner trước, rồi các ảnh chụp màn hình. */
export function mediaOf(game: GameInfo): string[] {
  const list = [game.bannerUrl ?? game.coverUrl, ...game.screenshots].filter((x): x is string => Boolean(x))
  return [...new Set(list)]
}
