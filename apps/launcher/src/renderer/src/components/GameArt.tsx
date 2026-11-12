import type { GameInfo } from '@shared/catalog'
import { FadeImage } from './FadeImage'

/**
 * Ảnh bìa/banner/icon của game. Khi chưa có ảnh thật (coverUrl/bannerUrl/iconUrl) thì vẽ
 * nền gradient theo màu nhấn của game để launcher vẫn trông hoàn chỉnh.
 * - icon: ô vuông nhỏ. Không có icon thì cắt phần TRÊN của cover (phần giữa cover thường là chữ tên game).
 */
export function GameArt({
  game,
  variant,
  className = ''
}: {
  game: GameInfo
  variant: 'cover' | 'banner' | 'icon'
  className?: string
}): React.JSX.Element {
  // Thiếu loại ảnh này thì dùng loại kia (cắt vừa khung) trước khi rơi về nền màu.
  const url =
    variant === 'banner'
      ? (game.bannerUrl ?? game.coverUrl)
      : variant === 'icon'
        ? (game.iconUrl ?? game.coverUrl ?? game.bannerUrl)
        : (game.coverUrl ?? game.bannerUrl)
  const position = variant === 'icon' && !game.iconUrl ? 'object-top' : ''
  if (url) {
    // Nền màu của game hiện trước, ảnh mờ dần phủ lên khi tải xong (không "bụp").
    return (
      <div className={`scheme-dark relative overflow-hidden ${className}`} style={{ background: `linear-gradient(160deg, ${game.accent}33, #12151d)` }}>
        <FadeImage src={url} alt={game.title} className={`absolute inset-0 size-full object-cover ${position}`} />
      </div>
    )
  }

  const initials = game.title
    .split(' ')
    .map((w) => w[0])
    .join('')
    .slice(0, 2)

  return (
    <div
      className={`scheme-dark relative overflow-hidden ${className}`}
      style={{
        background: `radial-gradient(120% 90% at 85% 15%, ${game.accent}cc 0%, transparent 55%),
                     radial-gradient(90% 80% at 10% 100%, ${game.accent}55 0%, transparent 60%),
                     linear-gradient(160deg, #1b2030 0%, #0d1017 100%)`
      }}
    >
      {variant === 'icon' ? (
        // Ô nhỏ: chữ viết tắt ở giữa, đọc được (không phải hoạ tiết mờ như cover/banner).
        <span className="pointer-events-none absolute inset-0 grid place-items-center font-display text-base font-black text-fg/85">
          {initials}
        </span>
      ) : (
        <span
          className="pointer-events-none absolute -right-4 -bottom-10 font-display leading-none font-black text-fg/10"
          style={{ fontSize: variant === 'banner' ? '22rem' : '9rem' }}
        >
          {initials}
        </span>
      )}
    </div>
  )
}
