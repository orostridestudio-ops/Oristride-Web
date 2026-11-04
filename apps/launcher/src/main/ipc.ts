import { app, BrowserWindow, ipcMain, type IpcMainEvent } from 'electron'
import { IPC, type AppInfo } from '@shared/ipc'
import { getGames, getNews } from './services/catalog'
import { getInstallStates } from './services/installs'

export function registerIpc(): void {
  const senderWindow = (e: IpcMainEvent): BrowserWindow | null =>
    BrowserWindow.fromWebContents(e.sender)

  ipcMain.on(IPC.windowMinimize, (e) => senderWindow(e)?.minimize())
  ipcMain.on(IPC.windowToggleMaximize, (e) => {
    const win = senderWindow(e)
    if (!win) return
    if (win.isMaximized()) win.unmaximize()
    else win.maximize()
  })
  ipcMain.on(IPC.windowClose, (e) => senderWindow(e)?.close())

  ipcMain.handle(
    IPC.appInfo,
    (): AppInfo => ({
      version: app.getVersion(),
      platform: process.platform,
      isPackaged: app.isPackaged
    })
  )

  ipcMain.handle(IPC.catalogGames, () => getGames())
  ipcMain.handle(IPC.catalogNews, () => getNews())
  ipcMain.handle(IPC.installStates, () => getInstallStates())
}
