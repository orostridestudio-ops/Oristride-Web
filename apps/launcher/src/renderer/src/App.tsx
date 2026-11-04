import { Navigate, Outlet, Route, Routes } from 'react-router-dom'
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

function Shell(): React.JSX.Element {
  const { user } = useAuth()
  if (user === undefined) {
    // Đang khôi phục phiên đăng nhập lần trước.
    return <div className="grid flex-1 place-items-center text-sm text-muted">Đang kết nối…</div>
  }
  if (!user) return <Navigate to="/login" replace />
  return (
    <div className="flex min-h-0 flex-1">
      <Sidebar />
      <main className="min-w-0 flex-1 overflow-y-auto">
        <Outlet />
      </main>
    </div>
  )
}

export default function App(): React.JSX.Element {
  return (
    <div className="flex h-full flex-col">
      <TitleBar />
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
