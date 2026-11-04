import { useCatalog } from '../state/catalog'
import { NewsList } from '../components/NewsList'

export default function News(): React.JSX.Element {
  const { news, games } = useCatalog()
  return (
    <div className="mx-auto max-w-3xl p-6">
      <h1 className="mb-6 font-display text-3xl font-bold">Tin tức</h1>
      <NewsList news={news} games={games} />
    </div>
  )
}
