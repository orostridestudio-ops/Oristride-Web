import { app } from 'electron'
import { autoUpdater } from 'electron-updater'

/**
 * Tự cập nhật launcher (không phải game). Chỉ chạy ở bản đã đóng gói.
 * Nguồn cập nhật cấu hình ở mục `publish` trong electron-builder.yml.
 */
export function initAutoUpdater(): void {
  if (!app.isPackaged) return
  autoUpdater.autoDownload = true
  autoUpdater.on('error', (err) => console.warn('[updater]', err.message))
  autoUpdater.checkForUpdatesAndNotify().catch((err: Error) => {
    console.warn('[updater] check failed:', err.message)
  })
}
