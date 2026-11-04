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
    return () => {
      alive = false
      off()
    }
  }, [])

  return <CatalogContext.Provider value={value}>{children}</CatalogContext.Provider>
}

export function useCatalog(): CatalogContextValue {
  const ctx = useContext(CatalogContext)
  if (!ctx) throw new Error('useCatalog must be used inside <CatalogProvider>')
  return ctx
}
