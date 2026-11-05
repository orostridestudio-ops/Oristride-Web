import { useEffect, useRef, useState } from 'react'
import { Navigate, Outlet, Route, Routes, useLocation, useNavigate, useParams } from 'react-router-dom'
import { WifiOff } from 'lucide-react'
import { TitleBar, WindowBar } from './components/TitleBar'
import { Rail } from './components/Rail'
import { useAuth } from './state/auth'
import { useCatalog } from './state/catalog'
import { useConfirm } from './state/confirm'
import { isBusy } from './lib/installStatus'
import { lastGame } from './lib/lastGame'
import Login from './pages/Login'
import Store from './pages/Store'
import Library from './pages/Library'
import GamePage from './pages/GamePage'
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
    <div className="absolute bottom-5 left-1/2 z-30 flex -translate-x-1/2 items-center gap-2 rounded-full border border-amber-400/20 bg-[#2a2210]/95 px-4 py-2 text-xs whitespace-nowrap text-amber-200 shadow-xl shadow-black/50">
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
  return (
    <div className="flex h-full">
      <Rail />
      <div className="relative flex min-w-0 flex-1 flex-col">
        <WindowBar />
        <OfflineBanner />
        <main ref={main} className="min-h-0 flex-1 overflow-y-auto">
          <Outlet />
        </main>
      </div>
    </div>
  )
}

/** Mở launcher: quay lại game mở gần nhất, không có thì game đầu tiên của người chơi, không có nữa thì Store. */
function Home(): React.JSX.Element {
  const { games, installs, loading } = useCatalog()
  if (loading) return <div className="h-full" />
  const mine = games.filter((g) => g.owned || installs[g.id]?.installedVersion || isBusy(installs[g.id]?.status))
  const last = lastGame()
  const pick = mine.find((g) => g.id === last) ?? mine[0]
  return <Navigate to={pick ? `/games/${pick.id}` : '/store'} replace />
}

/** Đường dẫn cũ /library/<id> (thông báo, bản cũ) → trang game. */
function LegacyGameRedirect(): React.JSX.Element {
  const { id } = useParams()
  return <Navigate to={id ? `/games/${id}` : '/'} replace />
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
          <Route index element={<Home />} />
          <Route path="store" element={<Store />} />
          <Route path="discover" element={<Navigate to="/store" replace />} />
          <Route path="games/:id" element={<GamePage />} />
          <Route path="library" element={<Library />} />
          <Route path="library/:id" element={<LegacyGameRedirect />} />
          <Route path="news" element={<News />} />
          <Route path="news/:id" element={<NewsArticle />} />
          <Route path="settings" element={<Settings />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </div>
  )
}
