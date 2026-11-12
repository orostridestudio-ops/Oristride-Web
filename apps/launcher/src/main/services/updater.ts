import { app, BrowserWindow } from 'electron'
import { autoUpdater } from 'electron-updater'
import { IPC, type LauncherUpdate, type UpdateCheckResult } from '@shared/ipc'
import { markQuitting, notifyIfAway } from './shell'
import { shutdownInstalls } from './installs'

/**
 * Tự cập nhật launcher (không phải game) — giống Steam / Epic:
 * kiểm tra lúc mở, mỗi 30 phút và khi người chơi quay lại cửa sổ (tối đa 1 lần / 10 phút),
 * tự tải bản mới ở nền, rồi hiện nút "Restart to update". Settings có nút "Check for updates".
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

  // Launcher ổn định thì hiếm khi có bản mới: hỏi lúc mở launcher, rồi tối đa mỗi ngày một lần
  // (launcher chạy ngầm dưới khay nhiều ngày vẫn được hỏi; mở cửa sổ sau khi quá hạn thì hỏi ngay).
  // Người chơi muốn kiểm tra ngay thì bấm "Check for updates" trong Settings.
  setTimeout(() => void checkLauncherUpdate(true), 5_000)
  setInterval(() => void checkLauncherUpdate(false), 60 * 60_000)
  app.on('browser-window-focus', () => void checkLauncherUpdate(false))
}

/** Khoảng cách tối thiểu giữa hai lần tự kiểm tra (nút trong Settings thì luôn kiểm tra ngay). */
const AUTO_CHECK_EVERY_MS = 24 * 60 * 60_000
let lastCheck = 0
let inFlight: Promise<UpdateCheckResult> | null = null

/**
 * Hỏi CDN có bản launcher mới không (có thì tự tải ở nền).
 * force = false: bỏ qua nếu đã hỏi trong 24 giờ qua (tự kiểm tra định kỳ / khi mở cửa sổ).
 */
export function checkLauncherUpdate(force: boolean): Promise<UpdateCheckResult> {
  if (!app.isPackaged) return Promise.resolve({ result: 'unsupported' })
  if (state.status === 'ready' || state.status === 'downloading') {
    return Promise.resolve({ result: 'available', version: state.version })
  }
  if (inFlight) return inFlight
  if (!force && Date.now() - lastCheck < AUTO_CHECK_EVERY_MS) return Promise.resolve({ result: 'skipped' })
  lastCheck = Date.now()
  inFlight = autoUpdater
    .checkForUpdates()
    .then((r): UpdateCheckResult => {
      if (r?.isUpdateAvailable) return { result: 'available', version: r.updateInfo.version }
      return { result: 'up-to-date', version: app.getVersion() }
    })
    .catch((err: Error): UpdateCheckResult => {
      console.warn('[updater] check failed:', err.message)
      return { result: 'error', message: 'Could not reach the update server. Check your connection.' }
    })
    .finally(() => {
      inFlight = null
    })
  return inFlight
}
