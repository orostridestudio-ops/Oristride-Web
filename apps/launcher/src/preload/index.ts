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
    }
  }
}

contextBridge.exposeInMainWorld('launcher', api)
