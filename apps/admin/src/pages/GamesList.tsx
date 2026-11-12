import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { Loader2, Plus, Sparkles, Star } from 'lucide-react'
import { Banner } from '../components/Form'
import { listGames, type GameRow } from '../lib/content'
import { planCleanup, runCleanup, type CleanupPlan } from '../lib/cleanupMedia'
import { fmtBytes } from '../lib/releases'

export default function GamesList(): React.JSX.Element {
  const [rows, setRows] = useState<GameRow[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const notice = (useLocation().state as { notice?: string } | null)?.notice

  useEffect(() => {
    listGames()
      .then(setRows)
      .catch((err: Error) => {
        setError(err.message)
        setRows([])
      })
  }, [])

  return (
    <div className="mx-auto max-w-5xl p-8">
      <div className="mb-6 flex items-center justify-between">
        <h1 className="font-display text-3xl font-bold">Games</h1>
        <Link
          to="/games/new"
          className="flex items-center gap-2 rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-hover"
        >
          <Plus size={16} /> New game
        </Link>
      </div>
      <p className="mb-4 text-sm text-muted">
        Edit what players see in the launcher and on orostride.com. Open a game and use <b className="text-white">Builds &amp; releases</b> to upload a new build.
      </p>
      {error && <Banner kind="error">{error}</Banner>}
      {notice && (
        <div className="mb-4">
          <Banner kind="ok">{notice}</Banner>
        </div>
      )}
      {rows === null ? (
        <Loader2 className="animate-spin text-muted" />
      ) : (
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-3">
          {rows.map((g) => (
            <Link
              key={g.id}
              to={`/games/${g.id}`}
              className="overflow-hidden rounded-xl border border-line bg-panel transition hover:-translate-y-0.5 hover:border-white/20"
            >
              <div
                className="relative aspect-video"
                style={{ background: g.banner_url ? undefined : `linear-gradient(160deg, ${g.accent}aa, #0d1017)` }}
              >
                {g.banner_url && <img src={g.banner_url} alt="" className="size-full object-cover" />}
                <div className="absolute top-2 left-2 flex gap-1">
                  {!g.published && <span className="rounded-full bg-black/70 px-2 py-0.5 text-xs">Hidden</span>}
                  {g.featured && (
                    <span className="flex items-center gap-1 rounded-full bg-black/70 px-2 py-0.5 text-xs text-gold">
                      <Star size={11} fill="currentColor" /> Featured
                    </span>
                  )}
                </div>
              </div>
              <div className="p-3">
                <div className="font-semibold">{g.title}</div>
                <div className="text-xs text-muted">
                  {g.id} · order {g.sort_order}
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
      <CleanupImages />
    </div>
  )
}

/** Dọn kho: ảnh đã thay / gỡ trên CMS và file game của các bản đã xoá. Quét trước (chỉ đếm), xác nhận rồi mới xoá. */
function CleanupImages(): React.JSX.Element {
  const [busy, setBusy] = useState<'scan' | 'delete' | null>(null)
  const [plan, setPlan] = useState<CleanupPlan | null>(null)
  const [result, setResult] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null)
  const images = plan ? plan.cdn.unused : 0
  const total = plan ? images + plan.files.deletedFiles : 0

  const scan = async (): Promise<void> => {
    setBusy('scan')
    setResult(null)
    try {
      setPlan(await planCleanup())
    } catch (err) {
      setResult({ kind: 'error', text: (err as Error).message })
    } finally {
      setBusy(null)
    }
  }

  const clean = async (): Promise<void> => {
    if (!plan) return
    setBusy('delete')
    try {
      const r = await runCleanup()
      setResult({
        kind: 'ok',
        text: `Deleted ${r.deleted} unused file${r.deleted === 1 ? '' : 's'}${r.freedBytes ? ` and freed ${fmtBytes(r.freedBytes)} on the CDN` : ''}.`
      })
      setPlan(null)
    } catch (err) {
      setResult({ kind: 'error', text: (err as Error).message })
    } finally {
      setBusy(null)
    }
  }

  return (
    <section className="mt-12 rounded-xl border border-line p-5">
      <h2 className="mb-1 font-semibold">Clean up storage</h2>
      <p className="mb-4 text-sm text-muted">
        Replacing or removing an image keeps the old file, and deleted versions can leave game files behind. This finds images no game or
        news post uses and game files no version uses, then deletes them. Save any game or news post you're still editing first: images
        you uploaded but haven't saved count as unused, and don't run this while a build is still uploading.
      </p>
      {plan && (
        <div className="mb-4 rounded-lg bg-white/5 px-4 py-3 text-sm">
          {total === 0 ? (
            <>
              Nothing to clean up: all {plan.cdn.inUse} images are used by a game or news post, and every game file belongs to a published
              version.
            </>
          ) : (
            <>
              Found{' '}
              {plan.files.deletedFiles > 0 && (
                <>
                  <b>
                    {plan.files.deletedFiles} unused game file{plan.files.deletedFiles === 1 ? '' : 's'} ({fmtBytes(plan.files.freedBytes)})
                  </b>
                  {images > 0 && ' and '}
                </>
              )}
              {images > 0 && (
                <b>
                  {images} unused image{images === 1 ? '' : 's'}
                  {plan.cdn.unused > 0 && <> ({fmtBytes(plan.cdn.freedBytes)})</>}
                </b>
              )}
              . Images in use (
              {plan.cdn.inUse}) and the files of every published version are kept. Deleting can't be undone.
            </>
          )}
        </div>
      )}
      {result && (
        <div className="mb-4">
          <Banner kind={result.kind}>{result.text}</Banner>
        </div>
      )}
      <div className="flex gap-3">
        <button
          onClick={() => void scan()}
          disabled={busy !== null}
          className="flex items-center gap-2 rounded-lg bg-white/10 px-4 py-2 text-sm font-semibold hover:bg-white/15 disabled:opacity-50"
        >
          {busy === 'scan' ? <Loader2 size={16} className="animate-spin" /> : <Sparkles size={16} />}
          {busy === 'scan' ? 'Scanning…' : plan ? 'Scan again' : 'Find unused files'}
        </button>
        {plan && total > 0 && (
          <button
            onClick={() => void clean()}
            disabled={busy !== null}
            className="flex items-center gap-2 rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-500 disabled:opacity-50"
          >
            {busy === 'delete' && <Loader2 size={16} className="animate-spin" />}
            Delete {total} unused file{total === 1 ? '' : 's'}
          </button>
        )}
      </div>
    </section>
  )
}
