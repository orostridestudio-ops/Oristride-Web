import type { GameInfo, NewsItem } from '@shared/catalog'
import type { GameManifest } from '@shared/manifest'
import { fetchLatest, fetchManifest } from './cdn'

/**
 * Danh mục game & tin tức.
 * Thông tin hiển thị (tên, mô tả, màu…) vẫn là dữ liệu giả — bước sau lấy từ Supabase.
 * Phiên bản mới nhất và dung lượng thì đọc thật từ kho (latest.json + manifest).
 */
const MOCK_GAMES: GameInfo[] = [
  {
    id: 'sky-raiders',
    title: 'Sky Raiders',
    tagline: 'Bắn máy bay arcade tốc độ cao',
    description:
      'Điều khiển phi đội qua những bầu trời rực lửa, nâng cấp vũ khí và đánh bại những con trùm khổng lồ. Game mẫu dùng để thử toàn bộ luồng tải → cập nhật → chơi.',
    developer: 'Orostride Studio',
    accent: '#f97316',
    latestVersion: '1.0.0',
    sizeBytes: 67 * 1024 * 1024,
    executable: 'SkyRaiders.exe',
    tags: ['Hành động', 'Arcade'],
    featured: true
  },
  {
    id: 'mystic-farm',
    title: 'Mystic Farm',
    tagline: 'Nông trại phép thuật thư giãn',
    description:
      'Trồng cây thần kỳ, nuôi sinh vật huyền bí và xây dựng ngôi làng của riêng bạn. Game mẫu thứ hai để thử cập nhật nhiều phiên bản.',
    developer: 'Orostride Studio',
    accent: '#22c55e',
    latestVersion: '0.3.1',
    sizeBytes: 40 * 1024 * 1024,
    executable: 'MysticFarm.exe',
    tags: ['Mô phỏng', 'Thư giãn']
  }
]

const MOCK_NEWS: NewsItem[] = [
  {
    id: 'n1',
    gameId: 'sky-raiders',
    title: 'Sky Raiders 1.0 chính thức ra mắt',
    summary: 'Phiên bản đầy đủ với 12 màn chơi, 5 trùm và chế độ vô tận.',
    publishedAt: '2026-11-01'
  },
  {
    id: 'n2',
    gameId: 'mystic-farm',
    title: 'Mystic Farm: mùa thu hoạch sắp đến',
    summary: 'Bản cập nhật tới sẽ thêm 8 loại cây mới, sửa lỗi lưu game và tối ưu hiệu năng.',
    publishedAt: '2026-10-25'
  },
  {
    id: 'n3',
    title: 'Chào mừng tới Orostride Launcher',
    summary: 'Nơi tải, cập nhật và chơi tất cả game của Orostride Studio.',
    publishedAt: '2026-10-20'
  }
]

/** Manifest mới nhất trên kho của từng game (lần đọc gần nhất). */
const latestManifests = new Map<string, GameManifest>()
let lastRefresh = 0
let refreshing: Promise<void> | null = null

async function refreshFromCdn(): Promise<void> {
  await Promise.all(
    MOCK_GAMES.map(async (g) => {
      try {
        const manifest = await fetchManifest(await fetchLatest(g.id))
        latestManifests.set(g.id, manifest)
      } catch (err) {
        console.warn(`[catalog] ${g.id}:`, (err as Error).message)
      }
    })
  )
  lastRefresh = Date.now()
}

/** Đọc lại kho nếu dữ liệu đã cũ hơn `maxAgeMs`. */
export async function ensureFresh(maxAgeMs = 30_000): Promise<void> {
  if (Date.now() - lastRefresh < maxAgeMs) return
  refreshing ??= refreshFromCdn().finally(() => (refreshing = null))
  await refreshing
}

export function getLatestManifest(gameId: string): GameManifest | undefined {
  return latestManifests.get(gameId)
}

export function setLatestManifest(manifest: GameManifest): void {
  latestManifests.set(manifest.gameId, manifest)
}

export async function getGames(): Promise<GameInfo[]> {
  await ensureFresh()
  return MOCK_GAMES.map((g) => {
    const m = latestManifests.get(g.id)
    return m ? { ...g, latestVersion: m.version, sizeBytes: m.totalSize, executable: m.executable } : g
  })
}

export async function getGame(gameId: string): Promise<GameInfo | undefined> {
  return (await getGames()).find((g) => g.id === gameId)
}

export async function getNews(): Promise<NewsItem[]> {
  return MOCK_NEWS
}
