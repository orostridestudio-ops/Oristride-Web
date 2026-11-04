import { contextBridge, ipcRenderer, type IpcRendererEvent } from 'electron'
import { IPC, type LauncherApi } from '@shared/ipc'
import type { InstallState } from '@shared/catalog'

const api: LauncherApi = {
  window: {
    minimize: () => ipcRenderer.send(IPC.windowMinimize),
    toggleMaximize: () => ipcRenderer.send(IPC.windowToggleMaximize),
    close: () => ipcRenderer.send(IPC.windowClose)
  },
  app: {
    info: () => ipcRenderer.invoke(IPC.appInfo)
  },
  catalog: {
    games: () => ipcRenderer.invoke(IPC.catalogGames),
    news: () => ipcRenderer.invoke(IPC.catalogNews)
  },
  install: {
    states: () => ipcRenderer.invoke(IPC.installStates),
    onStateChanged: (cb) => {
      const listener = (_: IpcRendererEvent, state: InstallState): void => cb(state)
      ipcRenderer.on(IPC.installStateChanged, listener)
      return () => ipcRenderer.removeListener(IPC.installStateChanged, listener)
    },
    start: (id) => ipcRenderer.invoke(IPC.installStart, id),
    pause: (id) => ipcRenderer.invoke(IPC.installPause, id),
    cancel: (id) => ipcRenderer.invoke(IPC.installCancel, id),
    verify: (id) => ipcRenderer.invoke(IPC.installVerify, id),
    uninstall: (id) => ipcRenderer.invoke(IPC.installUninstall, id),
    openFolder: (id) => ipcRenderer.invoke(IPC.installOpenFolder, id)
  },
  game: {
    play: (id) => ipcRenderer.invoke(IPC.gamePlay, id)
  },
  settings: {
    get: () => ipcRenderer.invoke(IPC.settingsGet),
    chooseInstallRoot: () => ipcRenderer.invoke(IPC.settingsChooseInstallRoot)
  }
}

contextBridge.exposeInMainWorld('launcher', api)
