import type { GameInfo, NewsItem } from '@shared/catalog'

/**
 * Danh mục game & tin tức.
 * MVP: dữ liệu giả. Bước sau: đọc từ Supabase (bảng `games`, `news`).
 */
const MOCK_GAMES: GameInfo[] = [
  {
    id: 'sky-raiders',
    title: 'Sky Raiders',
    tagline: 'Bắn máy bay arcade tốc độ cao',
    description:
      'Điều khiển phi đội qua những bầu trời rực lửa, nâng cấp vũ khí và đánh bại những con trùm khổng lồ. Game mẫu dùng để thử toàn bộ luồng tải → cập nhật → chơi.',
    developer: 'Rocket Game Studio',
    accent: '#f97316',
    latestVersion: '1.0.0',
    sizeBytes: 420 * 1024 * 1024,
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
    developer: 'Rocket Game Studio',
    accent: '#22c55e',
    latestVersion: '0.3.2',
    sizeBytes: 1.2 * 1024 * 1024 * 1024,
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
    title: 'Mystic Farm 0.3.2: mùa thu hoạch',
    summary: 'Thêm 8 loại cây mới, sửa lỗi lưu game và tối ưu hiệu năng.',
    publishedAt: '2026-10-25'
  },
  {
    id: 'n3',
    title: 'Chào mừng tới Rocket Launcher',
    summary: 'Nơi tải, cập nhật và chơi tất cả game của Rocket Game Studio.',
    publishedAt: '2026-10-20'
  }
]

export async function getGames(): Promise<GameInfo[]> {
  return MOCK_GAMES
}

export async function getNews(): Promise<NewsItem[]> {
  return MOCK_NEWS
}
