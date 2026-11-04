import { useState } from 'react'
import { Download, Gamepad2, Play, RefreshCw, RotateCcw, type LucideIcon } from 'lucide-react'
import type { GameInfo, InstallState } from '@shared/catalog'
import type { ActionResult } from '@shared/ipc'
import { useInstallDialog } from '../state/installDialog'

export interface GameAction {
  label: string
  Icon: LucideIcon
  /** null = không bấm được (đang chạy, chưa phát hành…) */
  run: (() => Promise<void>) | null
  pending: boolean
  error: string | null
  /** Game đang chạy: nút hiện dạng mờ. */
  passive: boolean
}

/**
 * Hành động chính của một game (TẢI VỀ / CẬP NHẬT / CHƠI / THỬ LẠI) — dùng chung cho nút lớn
 * ở trang game và nút nhỏ trên thẻ Thư viện để chúng luôn hành xử giống nhau.
 */
export function useGameAction(game: GameInfo | undefined, state: InstallState | undefined): GameAction {
  const { openInstall } = useInstallDialog()
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const api = window.launcher

  const wrap = (fn: () => Promise<ActionResult | boolean>) => async (): Promise<void> => {
    setPending(true)
    setError(null)
    try {
      const r = await fn()
      if (typeof r === 'object' && !r.ok) setError(r.error)
    } finally {
      setPending(false)
    }
  }

  const id = game?.id ?? state?.gameId ?? ''
  const status = state?.status ?? 'not-installed'
  // Cài mới (không phải tiếp tục một lượt tải dở) → mở hộp thoại cài đặt.
  const install = game ? wrap(() => openInstall(game)) : null
  const start = wrap(() => api.install.start(id))

  const base = { pending, error: error ?? (status === 'error' ? (state?.error ?? null) : null), passive: false }
  switch (status) {
    case 'installed':
      return { ...base, label: 'CHƠI', Icon: Play, run: wrap(() => api.game.play(id)) }
    case 'update-available':
      return { ...base, label: 'CẬP NHẬT', Icon: RefreshCw, run: start }
    case 'running':
      return { ...base, label: 'ĐANG CHẠY', Icon: Gamepad2, run: null, passive: true }
    case 'error':
      return { ...base, label: 'THỬ LẠI', Icon: RotateCcw, run: start }
    default:
      if (game && !game.latestVersion) return { ...base, label: 'SẮP RA MẮT', Icon: Download, run: null, passive: true }
      return { ...base, label: 'TẢI VỀ', Icon: Download, run: install }
  }
}
