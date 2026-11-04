import type { ActionResult } from '@shared/ipc'
import { useConfirm } from '../state/confirm'

/** Gỡ game: hỏi xác nhận bằng hộp thoại của launcher, rồi mới gọi main. */
export function useUninstall(): (game: { id: string; title: string }, installPath?: string) => Promise<ActionResult> {
  const confirm = useConfirm()
  return async (game, installPath) => {
    const yes = await confirm({
      title: `Uninstall ${game.title}?`,
      message: (
        <>
          This removes the game files from your computer. The game stays in your library, so you can install it again anytime.
          {installPath && <span className="mt-2 block truncate rounded-md bg-bg px-2 py-1 font-mono text-xs text-white/70">{installPath}</span>}
        </>
      ),
      confirmLabel: 'Uninstall',
      danger: true
    })
    if (!yes) return { ok: true }
    return window.launcher.install.uninstall(game.id)
  }
}
