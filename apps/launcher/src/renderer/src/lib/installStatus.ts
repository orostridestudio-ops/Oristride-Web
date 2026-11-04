import type { InstallState, InstallStatus } from '@shared/catalog'

/** Đang có việc chạy nền (thanh tiến trình thay cho nút chính). */
export function isBusy(status: InstallStatus | undefined): boolean {
  return status === 'downloading' || status === 'verifying' || status === 'installing' || status === 'paused'
}

/** Nhãn ngắn cho trạng thái — dùng ở thẻ game, thanh bên, thanh tiến trình. */
export function statusLabel(state: InstallState | undefined): string {
  switch (state?.status) {
    case 'downloading':
      return state.installedVersion ? 'Updating' : 'Downloading'
    case 'verifying':
      return state.job === 'verify' ? 'Verifying files' : 'Preparing'
    case 'installing':
      return 'Installing'
    case 'paused':
      return 'Paused'
    case 'installed':
      return 'Installed'
    case 'update-available':
      return 'Update available'
    case 'running':
      return 'Running'
    case 'error':
      return 'Error'
    default:
      return 'Not installed'
  }
}
