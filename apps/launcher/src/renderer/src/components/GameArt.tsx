import type { GameInfo } from '@shared/catalog'

/**
 * Ảnh bìa/banner của game. Khi chưa có ảnh thật (coverUrl/bannerUrl) thì vẽ
 * nền gradient theo màu nhấn của game để launcher vẫn trông hoàn chỉnh.
 */
export function GameArt({
  game,
  variant,
  className = ''
}: {
  game: GameInfo
  variant: 'cover' | 'banner'
  className?: string
}): React.JSX.Element {
  // Thiếu loại ảnh này thì dùng loại kia (cắt vừa khung) trước khi rơi về nền màu.
  const url = variant === 'banner' ? (game.bannerUrl ?? game.coverUrl) : (game.coverUrl ?? game.bannerUrl)
  if (url) {
    return <img src={url} alt={game.title} className={`object-cover ${className}`} draggable={false} />
  }

  const initials = game.title
    .split(' ')
    .map((w) => w[0])
    .join('')
    .slice(0, 2)

  return (
    <div
      className={`relative overflow-hidden ${className}`}
      style={{
        background: `radial-gradient(120% 90% at 85% 15%, ${game.accent}cc 0%, transparent 55%),
                     radial-gradient(90% 80% at 10% 100%, ${game.accent}55 0%, transparent 60%),
                     linear-gradient(160deg, #1b2030 0%, #0d1017 100%)`
      }}
    >
      <span
        className="pointer-events-none absolute -right-4 -bottom-10 font-display leading-none font-black text-white/10"
        style={{ fontSize: variant === 'banner' ? '22rem' : '9rem' }}
      >
        {initials}
      </span>
    </div>
  )
}
