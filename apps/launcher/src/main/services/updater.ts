import { app, BrowserWindow } from 'electron'
import { autoUpdater } from 'electron-updater'
import { IPC, type LauncherUpdate } from '@shared/ipc'
import { markQuitting, notifyIfAway } from './shell'
import { shutdownInstalls } from './installs'

/**
 * Tự cập nhật launcher (không phải game) — giống Steam / Epic:
 * kiểm tra lúc mở và mỗi 2 giờ, tự tải bản mới ở nền, rồi hiện nút "Restart to update".
 * Người chơi không bấm thì bản mới tự cài khi thoát launcher.
 * Nguồn cập nhật: mục `publish` trong electron-builder.yml (dev-cdn / R2), phát hành bằng
 * `npm run release:launcher`. Chỉ chạy ở bản đã đóng gói.
 */

let state: LauncherUpdate = { status: 'idle' }

function setState(next: LauncherUpdate): void {
  state = next
  for (const win of BrowserWindow.getAllWindows()) win.webContents.send(IPC.appUpdateChanged, state)
}

export function getUpdateState(): LauncherUpdate {
  return state
}

/** Cài bản mới ngay: dừng lượt tải game (tải tiếp được sau), thoát và chạy trình cài ở chế độ im lặng. */
export function installUpdateNow(): void {
  if (state.status !== 'ready') return
  shutdownInstalls()
  markQuitting()
  // isSilent = true: không hiện trình cài; isForceRunAfter = true: mở lại launcher sau khi cài.
  autoUpdater.quitAndInstall(true, true)
}

export function initAutoUpdater(): void {
  if (!app.isPackaged) return
  autoUpdater.autoDownload = true
  autoUpdater.autoInstallOnAppQuit = true

  autoUpdater.on('checking-for-update', () => {
    if (state.status !== 'ready' && state.status !== 'downloading') setState({ status: 'checking' })
  })
  autoUpdater.on('update-not-available', () => {
    if (state.status !== 'ready') setState({ status: 'idle' })
  })
  autoUpdater.on('update-available', (info) => setState({ status: 'downloading', version: info.version, progress: 0 }))
  autoUpdater.on('download-progress', (p) => setState({ status: 'downloading', version: state.version, progress: p.percent / 100 }))
  autoUpdater.on('update-downloaded', (info) => {
    setState({ status: 'ready', version: info.version })
    notifyIfAway('Launcher update ready', `Orostride Launcher ${info.version} will be installed when you restart.`)
  })
  autoUpdater.on('error', (err) => {
    console.warn('[updater]', err.message)
    if (state.status !== 'ready') setState({ status: 'idle' })
  })

  const check = (): void => {
    autoUpdater.checkForUpdates().catch((err: Error) => console.warn('[updater] check failed:', err.message))
  }
  setTimeout(check, 5_000)
  setInterval(check, 2 * 60 * 60_000)
}
