import type { InstallState, InstallStatus } from '@shared/catalog'

/** Đang có việc chạy nền (thanh tiến trình thay cho nút chính). */
export function isBusy(status: InstallStatus | undefined): boolean {
  return status === 'downloading' || status === 'verifying' || status === 'installing' || status === 'paused'
}

/** Nhãn ngắn cho trạng thái — dùng ở thẻ game, thanh bên, thanh tiến trình. */
export function statusLabel(state: InstallState | undefined): string {
  switch (state?.status) {
    case 'downloading':
      return state.installedVersion ? 'Đang cập nhật' : 'Đang tải'
    case 'verifying':
      return state.job === 'verify' ? 'Đang kiểm tra file' : 'Đang chuẩn bị'
    case 'installing':
      return 'Đang cài đặt'
    case 'paused':
      return 'Đã tạm dừng'
    case 'installed':
      return 'Đã cài'
    case 'update-available':
      return 'Có cập nhật'
    case 'running':
      return 'Đang chạy'
    case 'error':
      return 'Lỗi'
    default:
      return 'Chưa cài'
  }
}
