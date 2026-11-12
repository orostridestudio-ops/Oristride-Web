import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import type { GameInfo, InstallState, NewsItem } from '@shared/catalog'
import { useAuth } from './auth'

interface CatalogData {
  loading: boolean
  games: GameInfo[]
  news: NewsItem[]
  installs: Record<string, InstallState>
}

interface CatalogContextValue extends CatalogData {
  /** Đọc lại ngay (ví dụ sau khi bấm Get một game). */
  refresh(): Promise<void>
}

const CatalogContext = createContext<CatalogContextValue | null>(null)

export function CatalogProvider({ children }: { children: ReactNode }): React.JSX.Element {
  const { user } = useAuth()
  const [data, setData] = useState<CatalogData>({ loading: true, games: [], news: [], installs: {} })
  const alive = useRef(true)

  const refresh = useCallback(async () => {
    const [games, news, states] = await Promise.all([
      window.launcher.catalog.games(),
      window.launcher.catalog.news(),
      window.launcher.install.states()
    ])
    if (!alive.current) return
    setData({ loading: false, games, news, installs: Object.fromEntries(states.map((s) => [s.gameId, s])) })
  }, [])

  // Tải lần đầu, và tải lại khi đổi tài khoản (mỗi người sở hữu game khác nhau).
  useEffect(() => {
    if (user === undefined) return
    void refresh()
  }, [user?.id, user === undefined, refresh])

  useEffect(() => {
    alive.current = true
    const off = window.launcher.install.onStateChanged((state) =>
      setData((v) => ({ ...v, installs: { ...v.installs, [state.gameId]: state } }))
    )
    // Kiểm tra game mới / bản cập nhật trên máy chủ (game ít khi cập nhật nên không cần dày):
    // - cửa sổ đang mở: 60 phút một lần;
    // - launcher nằm dưới khay: 6 tiếng một lần (vẫn báo được "có bản cập nhật").
    // Quay lại cửa sổ sau khi đã quá hạn (ví dụ mở từ khay) thì kiểm tra ngay.
    // Mỗi lần kiểm tra chỉ tải lại toàn bộ khi danh mục có thay đổi (main/services/catalog.ts).
    const OPEN_EVERY = 60 * 60_000
    const TRAY_EVERY = 6 * 60 * 60_000
    let last = Date.now()
    const tick = (): void => {
      if (Date.now() - last < (document.hidden ? TRAY_EVERY : OPEN_EVERY)) return
      last = Date.now()
      void refresh()
    }
    const timer = window.setInterval(tick, 5 * 60_000)
    window.addEventListener('focus', tick)
    return () => {
      alive.current = false
      off()
      window.clearInterval(timer)
      window.removeEventListener('focus', tick)
    }
  }, [refresh])

  return <CatalogContext.Provider value={{ ...data, refresh }}>{children}</CatalogContext.Provider>
}

export function useCatalog(): CatalogContextValue {
  const ctx = useContext(CatalogContext)
  if (!ctx) throw new Error('useCatalog must be used inside <CatalogProvider>')
  return ctx
}
