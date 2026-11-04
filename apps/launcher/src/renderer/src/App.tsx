import { useEffect, useRef, useState } from 'react'
import { Navigate, Outlet, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import { WifiOff } from 'lucide-react'
import { TitleBar } from './components/TitleBar'
import { Sidebar } from './components/Sidebar'
import { useAuth } from './state/auth'
import Login from './pages/Login'
import Home from './pages/Home'
import Library from './pages/Library'
import GameDetail from './pages/GameDetail'
import News from './pages/News'
import NewsArticle from './pages/NewsArticle'
import Settings from './pages/Settings'

function useOnline(): boolean {
  const [online, setOnline] = useState(navigator.onLine)
  useEffect(() => {
    const up = (): void => setOnline(true)
    const down = (): void => setOnline(false)
    window.addEventListener('online', up)
    window.addEventListener('offline', down)
    return () => {
      window.removeEventListener('online', up)
      window.removeEventListener('offline', down)
    }
  }, [])
  return online
}

function OfflineBanner(): React.JSX.Element | null {
  const online = useOnline()
  if (online) return null
  return (
    <div className="flex items-center justify-center gap-2 bg-amber-500/15 py-1.5 text-xs text-amber-200">
      <WifiOff size={14} />
      Mất kết nối mạng — vẫn chơi được game đã cài; tải và cập nhật sẽ tiếp tục khi có mạng lại.
    </div>
  )
}

function Shell(): React.JSX.Element {
  const { user } = useAuth()
  const { pathname } = useLocation()
  const main = useRef<HTMLElement>(null)

  // Chuyển trang thì cuộn về đầu.
  useEffect(() => {
    main.current?.scrollTo({ top: 0 })
  }, [pathname])

  if (user === undefined) {
    // Đang khôi phục phiên đăng nhập lần trước.
    return <div className="grid flex-1 place-items-center text-sm text-muted">Đang kết nối…</div>
  }
  if (!user) return <Navigate to="/login" replace />
  return (
    <div className="flex min-h-0 flex-1">
      <Sidebar />
      <main ref={main} className="min-w-0 flex-1 overflow-y-auto">
        <div key={pathname} className="animate-[fadeIn_160ms_ease-out]">
          <Outlet />
        </div>
      </main>
    </div>
  )
}

export default function App(): React.JSX.Element {
  const navigate = useNavigate()

  // Bấm vào thông báo Windows / menu khay → main yêu cầu mở một trang.
  useEffect(() => window.launcher.app.onNavigate((path) => navigate(path)), [navigate])

  return (
    <div className="flex h-full flex-col">
      <TitleBar />
      <OfflineBanner />
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route element={<Shell />}>
          <Route index element={<Home />} />
          <Route path="library" element={<Library />} />
          <Route path="games/:id" element={<GameDetail />} />
          <Route path="news" element={<News />} />
          <Route path="news/:id" element={<NewsArticle />} />
          <Route path="settings" element={<Settings />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </div>
  )
}
