import type { GameInfo } from '@shared/catalog'

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  const units = ['KB', 'MB', 'GB', 'TB']
  let value = bytes / 1024
  let i = 0
  while (value >= 1024 && i < units.length - 1) {
    value /= 1024
    i++
  }
  return `${value.toFixed(value >= 100 ? 0 : 1)} ${units[i]}`
}

/** 75 → "1:15", 3725 → "1:02:05" */
export function formatDuration(totalSeconds: number): string {
  const s = Math.max(0, Math.round(totalSeconds))
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const sec = String(s % 60).padStart(2, '0')
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${sec}` : `${m}:${sec}`
}

export function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
}

/** Số đơn vị nhỏ nhất mỗi đơn vị tiền tệ (USD: 100 cent; VND, JPY: 1). */
const MINOR_UNITS: Record<string, number> = { VND: 1, JPY: 1, KRW: 1 }

/** "Free", "$9.99", "₫99,000"… */
export function formatPrice(game: Pick<GameInfo, 'isFree' | 'priceCents' | 'currency'>): string {
  if (game.isFree) return 'Free'
  const divisor = MINOR_UNITS[game.currency] ?? 100
  try {
    return new Intl.NumberFormat('en-US', { style: 'currency', currency: game.currency }).format(game.priceCents / divisor)
  } catch {
    return `${(game.priceCents / divisor).toFixed(2)} ${game.currency}`
  }
}
