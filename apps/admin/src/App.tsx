import { Navigate, Route, Routes } from 'react-router-dom'
import { Layout } from './components/Layout'
import NewsList from './pages/NewsList'
import NewsEdit from './pages/NewsEdit'
import GamesList from './pages/GamesList'
import GameEdit from './pages/GameEdit'

/** Đăng nhập do Cloudflare Access làm trước khi trang này tải: ai mở được trang là đã được phép. */
export default function App(): React.JSX.Element {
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
        <Route path="*" element={<Navigate to="/news" replace />} />
      </Route>
    </Routes>
  )
}
