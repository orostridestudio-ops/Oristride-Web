import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import type { GameInfo, InstallState, NewsItem } from '@shared/catalog'

interface CatalogContextValue {
  loading: boolean
  games: GameInfo[]
  news: NewsItem[]
  installs: Record<string, InstallState>
}

const CatalogContext = createContext<CatalogContextValue | null>(null)

export function CatalogProvider({ children }: { children: ReactNode }): React.JSX.Element {
  const [value, setValue] = useState<CatalogContextValue>({
    loading: true,
    games: [],
    news: [],
    installs: {}
  })

  useEffect(() => {
    let alive = true
    void Promise.all([
      window.launcher.catalog.games(),
      window.launcher.catalog.news(),
      window.launcher.install.states()
    ]).then(([games, news, states]) => {
      if (!alive) return
      setValue({
        loading: false,
        games,
        news,
        installs: Object.fromEntries(states.map((s) => [s.gameId, s]))
      })
    })

    const off = window.launcher.install.onStateChanged((state) =>
      setValue((v) => ({ ...v, installs: { ...v.installs, [state.gameId]: state } }))
    )

    // Kiểm tra bản mới trên máy chủ: mỗi 5 phút và mỗi khi người chơi quay lại cửa sổ launcher
    // (main tự giới hạn tối đa 1 lần đọc kho mỗi 30 giây).
    const refresh = (): void => {
      void Promise.all([
        window.launcher.catalog.games(),
        window.launcher.catalog.news(),
        window.launcher.install.states()
      ]).then(([games, news, states]) => {
        if (!alive) return
        setValue((v) => ({ ...v, games, news, installs: Object.fromEntries(states.map((s) => [s.gameId, s])) }))
      })
    }
    const timer = window.setInterval(refresh, 5 * 60_000)
    window.addEventListener('focus', refresh)

    return () => {
      alive = false
      off()
      window.clearInterval(timer)
      window.removeEventListener('focus', refresh)
    }
  }, [])

  return <CatalogContext.Provider value={value}>{children}</CatalogContext.Provider>
}

export function useCatalog(): CatalogContextValue {
  const ctx = useContext(CatalogContext)
  if (!ctx) throw new Error('useCatalog must be used inside <CatalogProvider>')
  return ctx
}
