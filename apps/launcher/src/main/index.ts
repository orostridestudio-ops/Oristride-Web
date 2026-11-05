import { join } from 'node:path'
import { app, BrowserWindow, screen, shell } from 'electron'
import { registerIpc } from './ipc'
import { initAutoUpdater } from './services/updater'
import { activeDownloadTitles, launchFromShortcut, shutdownInstalls } from './services/installs'
import { getGames } from './services/catalog'
import { appIcon, attachMainWindow, markQuitting, navigateTo, showMainWindow } from './services/shell'
import { initSettings } from './services/settings'
import { loadWindowState, trackWindowState } from './services/windowState'

const isDev = !app.isPackaged

/** Tên game đang tải (thay vì id) cho hộp thoại thoát. Danh sách game đã có sẵn trong bộ nhớ. */
let titles = new Map<string, string>()
const downloadingTitles = (): string[] => activeDownloadTitles().map((id) => titles.get(id) ?? id)

function launchArg(argv: string[]): string | undefined {
  return argv.find((a) => a.startsWith('--oro-launch='))?.slice('--oro-launch='.length)
}

async function createMainWindow(startHidden: boolean): Promise<BrowserWindow> {
  const saved = await loadWindowState()
  // Chỉ dùng vị trí đã lưu nếu nó vẫn nằm trên một màn hình đang cắm.
  const onScreen =
    saved?.x !== undefined &&
    screen.getAllDisplays().some((d) => {
      const b = d.workArea
      return saved.x! >= b.x - 50 && saved.y! >= b.y - 50 && saved.x! < b.x + b.width - 100 && saved.y! < b.y + b.height - 100
    })

  const win = new BrowserWindow({
    width: saved?.width ?? 1280,
    height: saved?.height ?? 760,
    x: onScreen ? saved?.x : undefined,
    y: onScreen ? saved?.y : undefined,
    minWidth: 1024,
    minHeight: 640,
    show: false,
    frame: false, // thanh tiêu đề tự vẽ trong React
    backgroundColor: '#0b0d12',
    title: 'Orostride Launcher',
    icon: appIcon(),
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  })
  if (saved?.maximized) win.maximize()
  trackWindowState(win)

  win.once('ready-to-show', () => {
    if (!startHidden) win.show()
  })

  // Link ngoài (tin tức, website) mở bằng trình duyệt mặc định, không mở trong launcher.
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://') || url.startsWith('http://')) void shell.openExternal(url)
    return { action: 'deny' }
  })
  // Không cho trang trong launcher tự điều hướng ra web ngoài.
  win.webContents.on('will-navigate', (e, url) => {
    const devUrl = process.env.ELECTRON_RENDERER_URL
    if (devUrl && url.startsWith(devUrl)) return
    if (url.startsWith('file://')) return
    e.preventDefault()
    if (url.startsWith('https://') || url.startsWith('http://')) void shell.openExternal(url)
  })

  if (isDev && process.env.ELECTRON_RENDERER_URL) {
    void win.loadURL(process.env.ELECTRON_RENDERER_URL)
  } else {
    void win.loadFile(join(__dirname, '../renderer/index.html'))
  }

  attachMainWindow(win, downloadingTitles)
  return win
}

// Bản dev (npm run dev) dùng thư mục dữ liệu riêng: chạy song song được với launcher đã cài,
// và không đụng vào phiên đăng nhập / danh sách game đã cài của bản thật.
if (!app.isPackaged) app.setPath('userData', `${app.getPath('userData')} (dev)`)

// Chỉ cho chạy 1 launcher cùng lúc.
if (!app.requestSingleInstanceLock()) {
  app.quit()
} else {
  app.on('second-instance', (_e, argv) => {
    const gameId = launchArg(argv)
    if (gameId) void launchFromShortcut(gameId, navigateTo)
    else showMainWindow()
  })

  app.whenReady().then(async () => {
    // Bản dev dùng ID riêng: Windows gắn thông báo với shortcut theo ID này. Dùng chung ID với bản đã cài
    // thì Windows có thể tạo/chọn shortcut "Electron" (electron.exe trong repo) và bấm thông báo của
    // launcher thật lại mở ra cửa sổ Electron trống.
    app.setAppUserModelId(app.isPackaged ? 'com.orostride.launcher' : 'com.orostride.launcher.dev')
    await initSettings()
    registerIpc()
    const gameId = launchArg(process.argv)
    await createMainWindow(Boolean(gameId))
    initAutoUpdater()
    void getGames().then((gs) => (titles = new Map(gs.map((g) => [g.id, g.title]))))
    if (gameId) void launchFromShortcut(gameId, navigateTo)

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) void createMainWindow(false)
      else showMainWindow()
    })
  })

  app.on('before-quit', () => {
    markQuitting()
    shutdownInstalls()
  })

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit()
  })
}
