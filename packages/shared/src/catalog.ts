/**
 * Thông tin game hiển thị trong launcher.
 * Phần mô tả lấy từ bảng `games` trên Supabase; phiên bản / dung lượng lấy từ kho file
 * (manifest) — chưa có nếu game chưa được phát hành hoặc không kết nối được kho.
 */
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
  /** Icon vuông cho chỗ hiển thị nhỏ (cột trái, danh sách đã cài). */
  iconUrl?: string
  /** Phiên bản mới nhất đang phát hành (từ latest.json). */
  latestVersion?: string
  /** Tổng dung lượng bản cài (byte, từ manifest). */
  sizeBytes?: number
  tags: string[]
  featured?: boolean
  /** Miễn phí → người chơi bấm Get để thêm vào Library. */
  isFree: boolean
  /** Giá theo đơn vị nhỏ nhất của tiền tệ (USD: cent). Chỉ có nghĩa khi isFree = false. */
  priceCents: number
  currency: string
  /** Người chơi đang đăng nhập đã sở hữu game này (có trong Library). */
  owned: boolean
  /** Ảnh chụp màn hình (16:9) cho thư viện ảnh của trang game. */
  screenshots: string[]
  /** yyyy-mm-dd; undefined = chưa công bố. */
  releaseDate?: string
  /** Cấu hình yêu cầu, mỗi dòng một mục. */
  requirements: string
}

export interface NewsItem {
  id: string
  gameId?: string
  title: string
  summary: string
  /** Nội dung bài (HTML từ CMS) — renderer phải lọc trước khi hiển thị. */
  bodyHtml?: string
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
