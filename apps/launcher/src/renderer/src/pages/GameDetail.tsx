import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, FolderOpen, ShieldCheck, Trash2 } from 'lucide-react'
import type { ActionResult } from '@shared/ipc'
import { useCatalog } from '../state/catalog'
import { GameArt } from '../components/GameArt'
import { PlayButton } from '../components/PlayButton'
import { NewsList } from '../components/NewsList'
import { formatBytes } from '../lib/format'
import { isBusy, statusLabel } from '../lib/installStatus'

export default function GameDetail(): React.JSX.Element {
  const { id } = useParams()
  const { games, news, installs, loading } = useCatalog()
  const game = games.find((g) => g.id === id)

  if (loading) return <div className="p-8 text-muted">Đang tải…</div>
  if (!game) return <div className="p-8 text-muted">Không tìm thấy game.</div>

  const install = installs[game.id]
  const installed = Boolean(install?.installedVersion)

  return (
    <div>
      <section className="relative h-[460px]">
        <GameArt game={game} variant="banner" className="absolute inset-0 size-full" />
        <div className="absolute inset-0 bg-gradient-to-t from-bg via-bg/50 to-transparent" />
        <Link
          to="/library"
          className="absolute top-5 left-6 inline-flex items-center gap-2 rounded-lg bg-black/30 px-3 py-1.5 text-sm backdrop-blur hover:bg-black/50"
        >
          <ArrowLeft size={16} /> Thư viện
        </Link>
        <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-6 px-8 pb-8">
          <div className="max-w-2xl">
            <h1 className="font-display text-6xl font-black tracking-tight">{game.title}</h1>
            <p className="mt-2 text-lg text-white/80">{game.tagline}</p>
          </div>
          <PlayButton gameId={game.id} state={install} />
        </div>
      </section>

      <div className="grid grid-cols-1 gap-8 px-8 pb-10 xl:grid-cols-[1fr_340px]">
        <section>
          <h2 className="mb-3 font-display text-xl font-bold">Giới thiệu</h2>
          <p className="leading-relaxed text-white/80">{game.description}</p>
          <h2 className="mt-8 mb-3 font-display text-xl font-bold">Tin tức</h2>
          <NewsList news={news.filter((n) => n.gameId === game.id)} games={games} />
        </section>
        <aside className="flex h-fit flex-col gap-4">
          <div className="rounded-xl border border-line bg-panel p-5 text-sm">
            <Info label="Trạng thái" value={statusLabel(install)} />
            <Info label="Phiên bản mới nhất" value={game.latestVersion ? `v${game.latestVersion}` : '—'} />
            <Info label="Phiên bản đã cài" value={install?.installedVersion ? `v${install.installedVersion}` : '—'} />
            <Info label="Dung lượng" value={install?.installedSize ?? game.sizeBytes ? formatBytes(install?.installedSize ?? game.sizeBytes ?? 0) : '—'} />
            <Info label="Nhà phát triển" value={game.developer} />
            <Info label="Thể loại" value={game.tags.join(', ')} />
          </div>
          {installed && <ManageActions gameId={game.id} busy={isBusy(install?.status) || install?.status === 'running'} installPath={install?.installPath} />}
        </aside>
      </div>
    </div>
  )
}

function ManageActions({
  gameId,
  busy,
  installPath
}: {
  gameId: string
  busy: boolean
  installPath?: string
}): React.JSX.Element {
  const [error, setError] = useState<string | null>(null)
  const api = window.launcher.install
  const run = async (fn: () => Promise<ActionResult>): Promise<void> => {
    setError(null)
    const r = await fn()
    if (!r.ok) setError(r.error)
  }

  return (
    <div className="rounded-xl border border-line bg-panel p-3 text-sm">
      <div className="px-2 pt-1 pb-2 text-xs font-semibold tracking-wide text-muted uppercase">Quản lý</div>
      <ActionRow icon={ShieldCheck} label="Kiểm tra & sửa file" disabled={busy} onClick={() => run(() => api.verify(gameId))} />
      <ActionRow icon={FolderOpen} label="Mở thư mục game" onClick={() => run(() => api.openFolder(gameId))} />
      <ActionRow icon={Trash2} label="Gỡ cài đặt" danger disabled={busy} onClick={() => run(() => api.uninstall(gameId))} />
      {installPath && <div className="truncate px-2 pt-2 text-xs text-muted" title={installPath}>{installPath}</div>}
      {error && <div className="mt-2 rounded-lg bg-red-500/15 px-3 py-2 text-xs text-red-300">{error}</div>}
    </div>
  )
}

function ActionRow(props: {
  icon: typeof Trash2
  label: string
  onClick(): void
  disabled?: boolean
  danger?: boolean
}): React.JSX.Element {
  const Icon = props.icon
  return (
    <button
      onClick={props.onClick}
      disabled={props.disabled}
      className={`flex w-full items-center gap-3 rounded-lg px-2 py-2 text-left transition hover:bg-white/5 disabled:pointer-events-none disabled:opacity-40 ${
        props.danger ? 'text-red-300' : ''
      }`}
    >
      <Icon size={16} />
      {props.label}
    </button>
  )
}

function Info({ label, value }: { label: string; value: string }): React.JSX.Element {
  return (
    <div className="flex justify-between gap-4 border-b border-line py-2.5 last:border-0">
      <span className="text-muted">{label}</span>
      <span className="text-right font-medium">{value}</span>
    </div>
  )
}
