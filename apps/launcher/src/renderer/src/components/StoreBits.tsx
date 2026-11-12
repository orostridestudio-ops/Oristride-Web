import { Heart } from 'lucide-react'
import type { GameInfo } from '@shared/catalog'
import { useCatalog } from '../state/catalog'

/** Nút trái tim: thêm / bỏ game khỏi Library (yêu thích, lưu trên máy). */
export function FavoriteButton({ gameId, size = 'sm' }: { gameId: string; size?: 'sm' | 'lg' }): React.JSX.Element {
  const { favorites, toggleFavorite } = useCatalog()
  const on = favorites.has(gameId)
  const label = on ? 'Remove from favorites' : 'Add to favorites'
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={on}
      onClick={(e) => {
        // Nằm trong thẻ game (là một link): không mở trang game khi bấm tim.
        e.preventDefault()
        e.stopPropagation()
        void toggleFavorite(gameId)
      }}
      className={`grid shrink-0 place-items-center rounded-full transition ${
        size === 'lg' ? 'size-12 border border-fg/15 bg-black/40 backdrop-blur hover:border-fg/40' : 'size-8 bg-black/55 backdrop-blur hover:bg-black/75'
      } ${on ? 'text-brand' : 'text-fg/80 hover:text-fg'}`}
    >
      <Heart size={size === 'lg' ? 20 : 15} fill={on ? 'currentColor' : 'none'} />
    </button>
  )
}

export function TagChips({ tags, max = 4 }: { tags: string[]; max?: number }): React.JSX.Element | null {
  if (tags.length === 0) return null
  return (
    <div className="flex flex-wrap gap-1.5">
      {tags.slice(0, max).map((t) => (
        <span key={t} className="rounded bg-fg/10 px-2 py-0.5 text-[11px] text-fg/80">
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
