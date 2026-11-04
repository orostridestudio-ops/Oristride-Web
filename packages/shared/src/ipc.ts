import type { GameInfo, InstallState, NewsItem } from './catalog'

/** Tên kênh IPC giữa main <-> renderer. Giữ tập trung để tránh gõ sai. */
export const IPC = {
  windowMinimize: 'window:minimize',
  windowToggleMaximize: 'window:toggle-maximize',
  windowClose: 'window:close',
  appInfo: 'app:info',
  catalogGames: 'catalog:games',
  catalogNews: 'catalog:news',
  installStates: 'install:states',
  installStateChanged: 'install:state-changed'
} as const

export interface AppInfo {
  version: string
  platform: string
  isPackaged: boolean
}

/** API mà preload expose ra `window.launcher` cho renderer. */
export interface LauncherApi {
  window: {
    minimize(): void
    toggleMaximize(): void
    close(): void
  }
  app: {
    info(): Promise<AppInfo>
  }
  catalog: {
    games(): Promise<GameInfo[]>
    news(): Promise<NewsItem[]>
  }
  install: {
    states(): Promise<InstallState[]>
    onStateChanged(cb: (state: InstallState) => void): () => void
  }
}
