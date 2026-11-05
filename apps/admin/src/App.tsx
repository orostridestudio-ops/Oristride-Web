import { Navigate, Route, Routes } from 'react-router-dom'
import { Loader2 } from 'lucide-react'
import { useAuth } from './lib/auth'
import { Layout } from './components/Layout'
import Login from './pages/Login'
import NotAdmin from './pages/NotAdmin'
import NewsList from './pages/NewsList'
import NewsEdit from './pages/NewsEdit'
import GamesList from './pages/GamesList'
import GameEdit from './pages/GameEdit'
import Releases from './pages/Releases'
import LauncherPage from './pages/LauncherPage'

export default function App(): React.JSX.Element {
  const { session, isAdmin } = useAuth()

  if (session === undefined || (session && isAdmin === undefined)) {
    return (
      <div className="grid min-h-screen place-items-center text-muted">
        <Loader2 className="animate-spin" />
      </div>
    )
  }
  if (!session) return <Login />
  if (!isAdmin) return <NotAdmin />

  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Navigate to="/news" replace />} />
        <Route path="news" element={<NewsList />} />
        <Route path="news/new" element={<NewsEdit />} />
        <Route path="news/:id" element={<NewsEdit />} />
        <Route path="games" element={<GamesList />} />
        <Route path="games/new" element={<GameEdit />} />
        <Route path="games/:id" element={<GameEdit />} />
        <Route path="games/:id/releases" element={<Releases />} />
        <Route path="launcher" element={<LauncherPage />} />
        <Route path="*" element={<Navigate to="/news" replace />} />
      </Route>
    </Routes>
  )
}
