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
  installStateChanged: 'install:state-changed',
  installStart: 'install:start',
  installPause: 'install:pause',
  installCancel: 'install:cancel',
  installVerify: 'install:verify',
  installUninstall: 'install:uninstall',
  installOpenFolder: 'install:open-folder',
  gamePlay: 'game:play',
  settingsGet: 'settings:get',
  settingsChooseInstallRoot: 'settings:choose-install-root'
} as const

export interface AppInfo {
  version: string
  platform: string
  isPackaged: boolean
  cdnUrl: string
}

export interface AppSettings {
  /** Thư mục cha chứa các game được cài mới. */
  installRoot: string
  /** Dung lượng trống của ổ chứa installRoot (byte), null nếu không đọc được. */
  freeBytes: number | null
}

/** Kết quả của một hành động: lỗi được trả về dạng dữ liệu để renderer hiển thị. */
export type ActionResult = { ok: true } | { ok: false; error: string }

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
    /** Tải mới, cập nhật, hoặc tiếp tục sau khi tạm dừng / lỗi. */
    start(gameId: string): Promise<ActionResult>
    pause(gameId: string): Promise<ActionResult>
    cancel(gameId: string): Promise<ActionResult>
    /** Kiểm tra sha256 toàn bộ file và tải lại file hỏng/thiếu. */
    verify(gameId: string): Promise<ActionResult>
    uninstall(gameId: string): Promise<ActionResult>
    openFolder(gameId: string): Promise<ActionResult>
  }
  game: {
    play(gameId: string): Promise<ActionResult>
  }
  settings: {
    get(): Promise<AppSettings>
    chooseInstallRoot(): Promise<AppSettings>
  }
}
