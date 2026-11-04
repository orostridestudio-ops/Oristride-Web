/** Thông tin game hiển thị trong launcher (sau này lấy từ bảng `games` trên Supabase). */
export interface GameInfo {
  id: string
  title: string
  tagline: string
  description: string
  developer: string
  /** Màu nhấn dùng cho banner / nút chơi khi chưa có ảnh bìa. */
  accent: string
  coverUrl?: string
  bannerUrl?: string
  /** Phiên bản mới nhất đang phát hành. */
  latestVersion: string
  /** Tổng dung lượng bản cài (byte). */
  sizeBytes: number
  /** Đường dẫn tương đối tới file chạy trong thư mục cài, ví dụ `MyGame.exe`. */
  executable: string
  tags: string[]
  featured?: boolean
}

export interface NewsItem {
  id: string
  gameId?: string
  title: string
  summary: string
  publishedAt: string
  imageUrl?: string
  url?: string
}

export type InstallStatus =
  | 'not-installed'
  /** Đang kiểm tra file trên đĩa (trước khi tải, hoặc khi người chơi bấm "Kiểm tra file"). */
  | 'verifying'
  | 'downloading'
  | 'paused'
  /** Đã tải xong, đang chép file vào thư mục game. */
  | 'installing'
  | 'installed'
  | 'update-available'
  | 'running'
  | 'error'

export interface InstallState {
  gameId: string
  status: InstallStatus
  installedVersion?: string
  latestVersion?: string
  installPath?: string
  /** Dung lượng bản đã cài (byte). */
  installedSize?: number
  /** 0..1 */
  progress?: number
  bytesDone?: number
  bytesTotal?: number
  /** byte/giây */
  speed?: number
  /** Trạng thái đang làm dở khi bị lỗi / tạm dừng: 'install' = tải/cập nhật, 'verify' = kiểm tra file. */
  job?: 'install' | 'verify'
  error?: string
}
