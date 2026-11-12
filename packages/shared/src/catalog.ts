import type { PublicGame, PublicNews } from './content'

/**
 * Thông tin game hiển thị trong launcher.
 * Phần mô tả lấy từ catalog/games.json trên CDN (CMS sinh ra); phiên bản / dung lượng lấy từ kho file
 * (manifest) — chưa có nếu game chưa được phát hành hoặc không kết nối được kho.
 */
export interface GameInfo extends PublicGame {
  /** Phiên bản mới nhất đang phát hành (từ latest.json). */
  latestVersion?: string
  /** Tổng dung lượng bản cài (byte, từ manifest). */
  sizeBytes?: number
}

/** Tin tức (catalog/news.json). bodyHtml phải được lọc trước khi hiển thị. */
export type NewsItem = PublicNews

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
  /** Lần mở game gần nhất (ISO). */
  lastPlayedAt?: string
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
