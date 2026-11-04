import { useEffect, useRef, useState } from 'react'
import { Navigate, Outlet, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import { WifiOff } from 'lucide-react'
import { TitleBar } from './components/TitleBar'
import { TopBar } from './components/TopBar'
import { useAuth } from './state/auth'
import { useConfirm } from './state/confirm'
import Login from './pages/Login'
import Store from './pages/Store'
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
      You're offline — installed games still work. Downloads and updates will resume when you're back online.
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
    return <div className="grid flex-1 place-items-center text-sm text-muted">Connecting…</div>
  }
  if (!user) return <Navigate to="/login" replace />
  // Library: đổi game bên trái không coi là chuyển trang (không hiệu ứng, không cuộn danh sách).
  const section = pathname.startsWith('/library') ? '/library' : pathname
  return (
    <div className="flex h-full flex-col">
      <TopBar />
      <OfflineBanner />
      <main ref={main} className="min-h-0 flex-1 overflow-y-auto">
        <div key={section} className="h-full animate-[fadeIn_160ms_ease-out]">
          <Outlet />
        </div>
      </main>
    </div>
  )
}

function LoginScreen(): React.JSX.Element {
  return (
    <div className="flex h-full flex-col">
      <TitleBar />
      <OfflineBanner />
      <Login />
    </div>
  )
}

export default function App(): React.JSX.Element {
  const navigate = useNavigate()

  const confirm = useConfirm()

  // Bấm vào thông báo Windows / menu khay → main yêu cầu mở một trang.
  useEffect(() => window.launcher.app.onNavigate((path) => navigate(path)), [navigate])

  // Thoát khi đang tải → hỏi bằng hộp thoại của launcher.
  useEffect(
    () =>
      window.launcher.app.onConfirmQuit(async (downloading) => {
        const yes = await confirm({
          title: 'Quit Orostride Launcher?',
          message: `${downloading.join(', ')} ${downloading.length > 1 ? 'are' : 'is'} still downloading. Quitting pauses the download — it resumes where it left off next time you open the launcher.`,
          confirmLabel: 'Quit',
          cancelLabel: 'Keep downloading',
          danger: true
        })
        if (yes) window.launcher.app.quit(true)
      }),
    [confirm]
  )

  return (
    <div className="h-full">
      <Routes>
        <Route path="/login" element={<LoginScreen />} />
        <Route element={<Shell />}>
          <Route index element={<Store />} />
          <Route path="library" element={<Library />} />
          <Route path="library/:id" element={<Library />} />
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
