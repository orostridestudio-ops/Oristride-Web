/**
 * Manifest của một phiên bản game. CLI publisher tạo ra file này sau khi build,
 * upload lên kho (R2 / dev CDN) tại: games/<gameId>/<version>/manifest.json
 * Launcher so sánh manifest mới với file trên máy để chỉ tải phần thay đổi.
 */
export interface GameManifest {
  schemaVersion: 1
  gameId: string
  version: string
  createdAt: string
  /** File chạy chính, tương đối với thư mục cài. */
  executable: string
  totalSize: number
  files: ManifestFile[]
}

export interface ManifestFile {
  /** Đường dẫn tương đối, luôn dùng dấu `/`. */
  path: string
  size: number
  /** SHA-256 dạng hex của nội dung file. */
  sha256: string
  /**
   * Khoá object trên kho chứa. Lưu theo hash (content-addressed) để các phiên bản
   * dùng chung file không phải upload lại: files/<sha256[0..2]>/<sha256>
   */
  objectKey: string
}

/** Con trỏ tới phiên bản hiện hành: games/<gameId>/latest.json */
export interface LatestPointer {
  gameId: string
  version: string
  manifestKey: string
}
