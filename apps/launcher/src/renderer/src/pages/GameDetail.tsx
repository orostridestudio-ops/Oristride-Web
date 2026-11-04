import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, Check, FolderOpen, ShieldCheck, Trash2 } from 'lucide-react'
import type { GameInfo } from '@shared/catalog'
import type { ActionResult } from '@shared/ipc'
import { useCatalog } from '../state/catalog'
import { GameArt } from '../components/GameArt'
import { PlayButton } from '../components/PlayButton'
import { NewsList } from '../components/NewsList'
import { formatBytes, formatPrice } from '../lib/format'
import { isBusy, statusLabel } from '../lib/installStatus'
import { useUninstall } from '../lib/useUninstall'

export default function GameDetail(): React.JSX.Element {
  const { id } = useParams()
  const navigate = useNavigate()
  const { games, news, installs, loading } = useCatalog()
  const game = games.find((g) => g.id === id)

  if (loading) return <div className="p-8 text-muted">Loading…</div>
  if (!game) return <div className="p-8 text-muted">Game not found.</div>

  const install = installs[game.id]
  const installed = Boolean(install?.installedVersion)
  const size = install?.installedSize ?? game.sizeBytes

  return (
    <div>
      <section className="relative h-[460px]">
        <GameArt game={game} variant="banner" className="absolute inset-0 size-full" />
        <div className="absolute inset-0 bg-gradient-to-t from-bg via-bg/50 to-transparent" />
        <button
          onClick={() => navigate(-1)}
          className="absolute top-5 left-6 inline-flex items-center gap-2 rounded-lg bg-black/30 px-3 py-1.5 text-sm backdrop-blur hover:bg-black/50"
        >
          <ArrowLeft size={16} /> Back
        </button>
        <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-6 px-8 pb-8">
          <div className="max-w-2xl">
            <div className="mb-3">
              {game.owned ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-green-500/20 px-2.5 py-1 text-xs font-semibold text-green-300 backdrop-blur">
                  <Check size={12} /> In your library
                </span>
              ) : (
                <span
                  className={`rounded-full px-2.5 py-1 text-xs font-bold backdrop-blur ${game.isFree ? 'bg-brand/90 text-white' : 'bg-white/90 text-black'}`}
                >
                  {formatPrice(game)}
                </span>
              )}
            </div>
            <h1 className="font-display text-6xl font-black tracking-tight">{game.title}</h1>
            <p className="mt-2 text-lg text-white/80">{game.tagline}</p>
          </div>
          <PlayButton game={game} state={install} />
        </div>
      </section>

      <div className="grid grid-cols-1 gap-8 px-8 pb-10 xl:grid-cols-[1fr_340px]">
        <section>
          <h2 className="mb-3 font-display text-xl font-bold">About</h2>
          <p className="leading-relaxed whitespace-pre-line text-white/80">{game.description}</p>
          <h2 className="mt-8 mb-3 font-display text-xl font-bold">News</h2>
          <NewsList news={news.filter((n) => n.gameId === game.id)} games={games} />
        </section>
        <aside className="flex h-fit flex-col gap-4">
          <div className="rounded-xl border border-line bg-panel p-5 text-sm">
            <Info label="Price" value={formatPrice(game)} />
            <Info label="Status" value={game.owned || installed ? statusLabel(install) : 'Not in library'} />
            <Info label="Latest version" value={game.latestVersion ? `v${game.latestVersion}` : '—'} />
            <Info label="Installed version" value={install?.installedVersion ? `v${install.installedVersion}` : '—'} />
            <Info label="Size" value={size ? formatBytes(size) : '—'} />
            <Info label="Developer" value={game.developer} />
            <Info label="Genres" value={game.tags.join(', ') || '—'} />
          </div>
          {installed && (
            <ManageActions game={game} busy={isBusy(install?.status) || install?.status === 'running'} installPath={install?.installPath} />
          )}
        </aside>
      </div>
    </div>
  )
}

function ManageActions({ game, busy, installPath }: { game: GameInfo; busy: boolean; installPath?: string }): React.JSX.Element {
  const [error, setError] = useState<string | null>(null)
  const api = window.launcher.install
  const uninstall = useUninstall()
  const run = async (fn: () => Promise<ActionResult>): Promise<void> => {
    setError(null)
    const r = await fn()
    if (!r.ok) setError(r.error)
  }

  return (
    <div className="rounded-xl border border-line bg-panel p-3 text-sm">
      <div className="px-2 pt-1 pb-2 text-xs font-semibold tracking-wide text-muted uppercase">Manage</div>
      <ActionRow icon={ShieldCheck} label="Verify & repair files" disabled={busy} onClick={() => run(() => api.verify(game.id))} />
      <ActionRow icon={FolderOpen} label="Open install folder" onClick={() => run(() => api.openFolder(game.id))} />
      <ActionRow icon={Trash2} label="Uninstall" danger disabled={busy} onClick={() => run(() => uninstall(game, installPath))} />
      {installPath && (
        <div className="truncate px-2 pt-2 text-xs text-muted" title={installPath}>
          {installPath}
        </div>
      )}
      {error && <div className="mt-2 rounded-lg bg-red-500/15 px-3 py-2 text-xs text-red-300">{error}</div>}
    </div>
  )
}

function ActionRow(props: { icon: typeof Trash2; label: string; onClick(): void; disabled?: boolean; danger?: boolean }): React.JSX.Element {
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
