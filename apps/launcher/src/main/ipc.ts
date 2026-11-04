import { app, BrowserWindow, ipcMain, type IpcMainEvent, type IpcMainInvokeEvent } from 'electron'
import { IPC, type AppInfo } from '@shared/ipc'
import { getGames, getNews } from './services/catalog'
import { CDN_URL } from './services/config'
import {
  cancelInstall,
  getInstallStates,
  openInstallFolder,
  pauseInstall,
  playGame,
  startInstall,
  uninstallGame,
  verifyGame
} from './services/installs'
import { chooseInstallRoot, getSettings } from './services/settings'

const winOf = (e: IpcMainEvent | IpcMainInvokeEvent): BrowserWindow | null => BrowserWindow.fromWebContents(e.sender)

/** gameId đến từ renderer → kiểm tra dạng trước khi dùng. */
function gameIdArg(value: unknown): string {
  if (typeof value !== 'string' || !/^[a-z0-9][a-z0-9-]{1,48}$/.test(value)) throw new Error('gameId không hợp lệ')
  return value
}

export function registerIpc(): void {
  ipcMain.on(IPC.windowMinimize, (e) => winOf(e)?.minimize())
  ipcMain.on(IPC.windowToggleMaximize, (e) => {
    const win = winOf(e)
    if (!win) return
    if (win.isMaximized()) win.unmaximize()
    else win.maximize()
  })
  ipcMain.on(IPC.windowClose, (e) => winOf(e)?.close())

  ipcMain.handle(
    IPC.appInfo,
    (): AppInfo => ({
      version: app.getVersion(),
      platform: process.platform,
      isPackaged: app.isPackaged,
      cdnUrl: CDN_URL
    })
  )

  ipcMain.handle(IPC.catalogGames, () => getGames())
  ipcMain.handle(IPC.catalogNews, () => getNews())

  ipcMain.handle(IPC.installStates, () => getInstallStates())
  ipcMain.handle(IPC.installStart, (_e, id) => startInstall(gameIdArg(id)))
  ipcMain.handle(IPC.installPause, (_e, id) => pauseInstall(gameIdArg(id)))
  ipcMain.handle(IPC.installCancel, (_e, id) => cancelInstall(gameIdArg(id)))
  ipcMain.handle(IPC.installVerify, (_e, id) => verifyGame(gameIdArg(id)))
  ipcMain.handle(IPC.installUninstall, (e, id) => uninstallGame(gameIdArg(id), winOf(e)))
  ipcMain.handle(IPC.installOpenFolder, (_e, id) => openInstallFolder(gameIdArg(id)))
  ipcMain.handle(IPC.gamePlay, (e, id) => playGame(gameIdArg(id), winOf(e)))

  ipcMain.handle(IPC.settingsGet, () => getSettings())
  ipcMain.handle(IPC.settingsChooseInstallRoot, (e) => chooseInstallRoot(winOf(e)))
}
