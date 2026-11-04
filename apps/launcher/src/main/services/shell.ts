import { join } from 'node:path'
import { app, BrowserWindow, dialog, Menu, nativeImage, Notification, Tray, type NativeImage } from 'electron'
import { IPC } from '@shared/ipc'
import { closeToTraySync } from './settings'

/**
 * Phần "vỏ" của launcher trên Windows: cửa sổ chính, khay hệ thống, thông báo, thanh tiến trình taskbar.
 * - Bấm X: thu xuống khay (tải vẫn chạy). Tắt được trong Cài đặt — nhưng khi đang tải thì luôn thu xuống khay.
 * - Thoát hẳn (menu khay / nút Thoát): hỏi lại nếu còn game đang tải.
 */

let mainWindow: BrowserWindow | null = null
let tray: Tray | null = null
let quitting = false
let trayHintShown = false
let hasActiveDownloads: () => string[] = () => []

export function resourcePath(name: string): string {
  return app.isPackaged ? join(process.resourcesPath, name) : join(app.getAppPath(), 'resources', name)
}

export function appIcon(): NativeImage {
  return nativeImage.createFromPath(resourcePath('icon.png'))
}

export function getMainWindow(): BrowserWindow | null {
  return mainWindow && !mainWindow.isDestroyed() ? mainWindow : null
}

/** Hiện cửa sổ (kể cả khi đang ẩn trong khay) và đưa lên trước. */
export function showMainWindow(): void {
  const win = getMainWindow()
  if (!win) return
  if (win.isMinimized()) win.restore()
  win.show()
  win.focus()
}

export function navigateTo(path: string): void {
  showMainWindow()
  getMainWindow()?.webContents.send(IPC.appNavigate, path)
}

/** `activeDownloads` trả về tên các game đang tải — để quyết định thu xuống khay / hỏi khi thoát. */
export function attachMainWindow(win: BrowserWindow, activeDownloads: () => string[]): void {
  mainWindow = win
  hasActiveDownloads = activeDownloads

  win.on('close', (e) => {
    if (quitting) return
    if (closeToTraySync() || hasActiveDownloads().length > 0) {
      e.preventDefault()
      win.hide()
      if (!trayHintShown && tray) {
        trayHintShown = true
        notify('Orostride vẫn đang chạy', 'Launcher thu nhỏ xuống khay hệ thống. Chuột phải vào biểu tượng để thoát hẳn.')
      }
    }
  })

  createTray()
}

function createTray(): void {
  if (tray) return
  const icon = nativeImage.createFromPath(resourcePath('tray.png'))
  tray = new Tray(icon.isEmpty() ? appIcon().resize({ width: 16, height: 16 }) : icon)
  tray.setToolTip('Orostride Launcher')
  tray.on('click', showMainWindow)
  tray.on('double-click', showMainWindow)
  tray.setContextMenu(
    Menu.buildFromTemplate([
      { label: 'Mở Orostride Launcher', click: showMainWindow },
      { label: 'Thư viện', click: () => navigateTo('/library') },
      { type: 'separator' },
      { label: 'Thoát', click: () => void requestQuit() }
    ])
  )
}

/** Thoát hẳn: hỏi lại nếu đang tải (lượt tải sẽ tạm dừng, lần sau mở launcher tải tiếp). */
export async function requestQuit(): Promise<void> {
  const busy = hasActiveDownloads()
  if (busy.length > 0) {
    const win = getMainWindow()
    const opts = {
      type: 'question' as const,
      buttons: ['Thoát', 'Tiếp tục tải'],
      defaultId: 1,
      cancelId: 1,
      title: 'Thoát Orostride Launcher?',
      message: `Đang tải: ${busy.join(', ')}`,
      detail: 'Thoát bây giờ sẽ tạm dừng lượt tải. Lần sau mở launcher, bấm Tiếp tục để tải tiếp từ chỗ đã dừng.'
    }
    if (win?.isVisible()) {
      const { response } = await dialog.showMessageBox(win, opts)
      if (response !== 0) return
    } else {
      const { response } = await dialog.showMessageBox(opts)
      if (response !== 0) return
    }
  }
  quitting = true
  app.quit()
}

export function markQuitting(): void {
  quitting = true
}

/** Thông báo Windows. `onClickPath`: trang mở ra khi bấm vào thông báo. */
export function notify(title: string, body: string, onClickPath?: string): void {
  if (!Notification.isSupported()) return
  const n = new Notification({ title, body, icon: appIcon(), silent: false })
  n.on('click', () => (onClickPath ? navigateTo(onClickPath) : showMainWindow()))
  n.show()
}

/** Chỉ báo khi người chơi không nhìn vào launcher (đang ẩn, thu nhỏ hoặc ở cửa sổ khác). */
export function notifyIfAway(title: string, body: string, onClickPath?: string): void {
  const win = getMainWindow()
  if (win && win.isVisible() && win.isFocused()) return
  notify(title, body, onClickPath)
}

/** Thanh tiến trình trên biểu tượng taskbar. progress < 0 = ẩn. */
export function setTaskbarProgress(progress: number, mode: 'normal' | 'paused' | 'error' = 'normal'): void {
  getMainWindow()?.setProgressBar(progress < 0 ? -1 : Math.min(1, progress), { mode })
}
