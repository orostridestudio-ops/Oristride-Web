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
  settingsChooseInstallRoot: 'settings:choose-install-root',
  authGetUser: 'auth:get-user',
  authUserChanged: 'auth:user-changed',
  authSignIn: 'auth:sign-in',
  authSignUp: 'auth:sign-up',
  authResetPassword: 'auth:reset-password',
  authSignInWithGoogle: 'auth:sign-in-google',
  authCancelGoogle: 'auth:cancel-google',
  authSignOut: 'auth:sign-out',
  settingsUpdate: 'settings:update',
  installPrepare: 'install:prepare',
  installChooseFolder: 'install:choose-folder',
  appNavigate: 'app:navigate',
  appQuit: 'app:quit',
  appConfirmQuit: 'app:confirm-quit',
  storeClaim: 'store:claim',
  appUpdateState: 'app:update-state',
  appUpdateChanged: 'app:update-changed',
  appInstallUpdate: 'app:install-update',
  appCheckUpdate: 'app:check-update'
} as const

/** Trạng thái tự cập nhật của chính launcher. */
export interface LauncherUpdate {
  status: 'idle' | 'checking' | 'downloading' | 'ready'
  version?: string
  /** 0..1 khi đang tải */
  progress?: number
}

/** Kết quả bấm "Check for updates". skipped: vừa kiểm tra xong; unsupported: bản dev. */
export interface UpdateCheckResult {
  result: 'available' | 'up-to-date' | 'error' | 'skipped' | 'unsupported'
  version?: string
  message?: string
}

/** Thông tin cho hộp thoại "Cài đặt game" trước khi tải. */
export interface InstallPlan {
  /** Thư mục cha sẽ chứa game (mặc định trong Cài đặt, hoặc người chơi vừa chọn). */
  installRoot: string
  /** Thư mục game thực tế: <installRoot>/<Tên game> */
  installPath: string
  requiredBytes: number | null
  freeBytes: number | null
}

export interface InstallOptions {
  installRoot?: string
  desktopShortcut?: boolean
}

/** Thông tin người chơi hiển thị trong launcher (không chứa token). */
export interface AuthUser {
  id: string
  email: string
  displayName: string
  avatarUrl?: string
  provider: string
}

export type SignUpResult = ActionResult & { needsEmailConfirmation?: boolean }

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
  /** Bấm X → thu xuống khay hệ thống thay vì thoát (mặc định bật). */
  closeToTray: boolean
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
    /** Main yêu cầu chuyển trang (ví dụ bấm vào thông báo Windows). */
    onNavigate(cb: (path: string) => void): () => void
    /** Thoát hẳn launcher. force = đã xác nhận (bỏ qua câu hỏi khi đang tải). */
    quit(force?: boolean): void
    /** Main hỏi xác nhận thoát vì còn game đang tải (danh sách tên game). */
    onConfirmQuit(cb: (downloading: string[]) => void): () => void
    /** Bản launcher mới (tự cập nhật). */
    updateState(): Promise<LauncherUpdate>
    onUpdateChanged(cb: (u: LauncherUpdate) => void): () => void
    /** Khởi động lại để cài bản launcher mới đã tải xong. */
    installUpdate(): void
    /** Hỏi CDN ngay có bản launcher mới không (nút trong Settings). */
    checkUpdate(): Promise<UpdateCheckResult>
  }
  store: {
    /** Nhận game miễn phí vào Library. */
    claim(gameId: string): Promise<ActionResult>
  }
  catalog: {
    games(): Promise<GameInfo[]>
    news(): Promise<NewsItem[]>
  }
  install: {
    states(): Promise<InstallState[]>
    onStateChanged(cb: (state: InstallState) => void): () => void
    /** Thông tin cho hộp thoại cài đặt (chỗ cài, dung lượng cần / còn trống). */
    prepare(gameId: string, installRoot?: string): Promise<InstallPlan>
    /** Hộp thoại chọn thư mục; null nếu huỷ. */
    chooseFolder(defaultPath: string): Promise<string | null>
    /** Tải mới, cập nhật, hoặc tiếp tục sau khi tạm dừng / lỗi. `options` chỉ dùng khi cài mới. */
    start(gameId: string, options?: InstallOptions): Promise<ActionResult>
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
    update(patch: Partial<Pick<AppSettings, 'closeToTray'>>): Promise<AppSettings>
  }
  auth: {
    /** Người chơi đang đăng nhập (đã khôi phục phiên từ lần trước nếu còn hạn), hoặc null. */
    getUser(): Promise<AuthUser | null>
    onUserChanged(cb: (user: AuthUser | null) => void): () => void
    signIn(email: string, password: string): Promise<ActionResult>
    signUp(email: string, password: string, displayName: string): Promise<SignUpResult>
    resetPassword(email: string): Promise<ActionResult>
    /** Mở trình duyệt để đăng nhập Google; resolve khi xong, bị huỷ, hoặc hết 5 phút. */
    signInWithGoogle(): Promise<ActionResult>
    cancelGoogle(): Promise<void>
    signOut(): Promise<void>
  }
}
