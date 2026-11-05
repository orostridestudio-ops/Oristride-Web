import { contextBridge, ipcRenderer, type IpcRendererEvent } from 'electron'
import { IPC, type LauncherApi } from '@shared/ipc'
import type { InstallState } from '@shared/catalog'
import type { AuthUser, LauncherUpdate } from '@shared/ipc'

const api: LauncherApi = {
  window: {
    minimize: () => ipcRenderer.send(IPC.windowMinimize),
    toggleMaximize: () => ipcRenderer.send(IPC.windowToggleMaximize),
    close: () => ipcRenderer.send(IPC.windowClose)
  },
  app: {
    info: () => ipcRenderer.invoke(IPC.appInfo),
    onNavigate: (cb) => {
      const listener = (_: IpcRendererEvent, path: string): void => cb(path)
      ipcRenderer.on(IPC.appNavigate, listener)
      return () => ipcRenderer.removeListener(IPC.appNavigate, listener)
    },
    quit: (force) => ipcRenderer.send(IPC.appQuit, force === true),
    onConfirmQuit: (cb) => {
      const listener = (_: IpcRendererEvent, downloading: string[]): void => cb(downloading)
      ipcRenderer.on(IPC.appConfirmQuit, listener)
      return () => ipcRenderer.removeListener(IPC.appConfirmQuit, listener)
    },
    updateState: () => ipcRenderer.invoke(IPC.appUpdateState),
    onUpdateChanged: (cb) => {
      const listener = (_: IpcRendererEvent, u: LauncherUpdate): void => cb(u)
      ipcRenderer.on(IPC.appUpdateChanged, listener)
      return () => ipcRenderer.removeListener(IPC.appUpdateChanged, listener)
    },
    installUpdate: () => ipcRenderer.send(IPC.appInstallUpdate),
    checkUpdate: () => ipcRenderer.invoke(IPC.appCheckUpdate)
  },
  store: {
    claim: (id) => ipcRenderer.invoke(IPC.storeClaim, id)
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
    prepare: (id, root) => ipcRenderer.invoke(IPC.installPrepare, id, root),
    chooseFolder: (def) => ipcRenderer.invoke(IPC.installChooseFolder, def),
    start: (id, opts) => ipcRenderer.invoke(IPC.installStart, id, opts),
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
    chooseInstallRoot: () => ipcRenderer.invoke(IPC.settingsChooseInstallRoot),
    update: (patch) => ipcRenderer.invoke(IPC.settingsUpdate, patch)
  },
  auth: {
    getUser: () => ipcRenderer.invoke(IPC.authGetUser),
    onUserChanged: (cb) => {
      const listener = (_: IpcRendererEvent, user: AuthUser | null): void => cb(user)
      ipcRenderer.on(IPC.authUserChanged, listener)
      return () => ipcRenderer.removeListener(IPC.authUserChanged, listener)
    },
    signIn: (email, password) => ipcRenderer.invoke(IPC.authSignIn, email, password),
    signUp: (email, password, name) => ipcRenderer.invoke(IPC.authSignUp, email, password, name),
    resetPassword: (email) => ipcRenderer.invoke(IPC.authResetPassword, email),
    signInWithGoogle: () => ipcRenderer.invoke(IPC.authSignInWithGoogle),
    cancelGoogle: () => ipcRenderer.invoke(IPC.authCancelGoogle),
    signOut: () => ipcRenderer.invoke(IPC.authSignOut)
  }
}

contextBridge.exposeInMainWorld('launcher', api)
