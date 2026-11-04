import { useState } from 'react'
import { Download, Gamepad2, Play, Plus, RefreshCw, RotateCcw, ShoppingCart, type LucideIcon } from 'lucide-react'
import type { GameInfo, InstallState } from '@shared/catalog'
import type { ActionResult } from '@shared/ipc'
import { useInstallDialog } from '../state/installDialog'
import { useCatalog } from '../state/catalog'
import { formatPrice } from './format'

export interface GameAction {
  label: string
  Icon: LucideIcon
  /** null = không bấm được (đang chạy, chưa phát hành, chưa bán…) */
  run: (() => Promise<void>) | null
  pending: boolean
  error: string | null
  /** Nút hiện dạng mờ (đang chạy / chưa mở bán). */
  passive: boolean
}

/**
 * Hành động chính của một game — dùng chung cho Store, trang game và thẻ Library:
 * GET (miễn phí, chưa sở hữu) · giá (trả phí, chưa bán) · INSTALL · UPDATE · PLAY · RETRY.
 */
export function useGameAction(game: GameInfo | undefined, state: InstallState | undefined): GameAction {
  const { openInstall } = useInstallDialog()
  const { refresh } = useCatalog()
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
  const base = { pending, error: error ?? (status === 'error' ? (state?.error ?? null) : null), passive: false }

  switch (status) {
    case 'installed':
      return { ...base, label: 'PLAY', Icon: Play, run: wrap(() => api.game.play(id)) }
    case 'update-available':
      return { ...base, label: 'UPDATE', Icon: RefreshCw, run: wrap(() => api.install.start(id)) }
    case 'running':
      return { ...base, label: 'RUNNING', Icon: Gamepad2, run: null, passive: true }
    case 'error':
      return { ...base, label: 'RETRY', Icon: RotateCcw, run: wrap(() => api.install.start(id)) }
  }

  if (!game) return { ...base, label: 'INSTALL', Icon: Download, run: null, passive: true }

  // Chưa có trong Library → nhận (miễn phí) hoặc mua (chưa mở bán).
  if (!game.owned) {
    if (!game.isFree) return { ...base, label: `${formatPrice(game)} · SOON`, Icon: ShoppingCart, run: null, passive: true }
    return {
      ...base,
      label: 'GET',
      Icon: Plus,
      run: wrap(async () => {
        const r = await api.store.claim(id)
        if (r.ok) await refresh()
        return r
      })
    }
  }

  if (!game.latestVersion) return { ...base, label: 'COMING SOON', Icon: Download, run: null, passive: true }
  return { ...base, label: 'INSTALL', Icon: Download, run: wrap(() => openInstall(game)) }
}
