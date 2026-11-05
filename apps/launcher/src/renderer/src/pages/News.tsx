import { useCatalog } from '../state/catalog'
import { NewsList } from '../components/NewsList'

export default function News(): React.JSX.Element {
  const { news, games } = useCatalog()
  return (
    <div className="mx-auto max-w-3xl px-8 pt-14 pb-12">
      <h1 className="mb-6 font-display text-4xl font-black tracking-tight">News</h1>
      <NewsList news={news} games={games} />
    </div>
  )
}
