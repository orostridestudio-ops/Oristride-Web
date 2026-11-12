import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { CloudUpload, Loader2, Plus, Sparkles, Star } from 'lucide-react'
import { Banner } from '../components/Form'
import { errorText, supabase, type GameRow } from '../lib/supabase'
import { moveOldMedia, scanOldMedia, type MoveScan } from '../lib/moveMedia'
import { planCleanup, runCleanup, type CleanupPlan } from '../lib/cleanupMedia'
import { fmtBytes } from '../lib/releases'

export default function GamesList(): React.JSX.Element {
  const [rows, setRows] = useState<GameRow[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const notice = (useLocation().state as { notice?: string } | null)?.notice

  useEffect(() => {
    void supabase
      .from('games')
      .select('*')
      .order('sort_order')
      .order('title')
      .then(({ data, error: err }) => {
        if (err) setError(errorText(err))
        setRows((data as GameRow[]) ?? [])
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
        Edit what players see in the Store. Open a game and use <b className="text-white">Builds &amp; releases</b> to upload a new build.
      </p>
      {error && <Banner kind="error">{error}</Banner>}
      {notice && (
        <div className="mb-4">
          <Banner kind="ok">{notice}</Banner>
        </div>
      )}
      <MoveMediaBanner />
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

/** Còn ảnh trên Supabase Storage (băng thông có hạn) → một nút chuyển hết sang CDN. Không còn thì không hiện gì. */
function MoveMediaBanner(): React.JSX.Element | null {
  const [scan, setScan] = useState<MoveScan | null>(null)
  const [progress, setProgress] = useState<string | null>(null)
  const [result, setResult] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null)

  useEffect(() => {
    void scanOldMedia()
      .then(setScan)
      .catch(() => setScan(null))
  }, [])

  const run = async (): Promise<void> => {
    if (!scan) return
    setResult(null)
    setProgress(`0 / ${scan.count}`)
    try {
      const n = await moveOldMedia(scan, (d, t) => setProgress(`${d} / ${t}`))
      setResult({ kind: 'ok', text: `Moved ${n} image${n === 1 ? '' : 's'} to the CDN. The launcher and website pick up the new links within a few minutes.` })
      setScan(await scanOldMedia())
    } catch (err) {
      setResult({ kind: 'error', text: `${(err as Error).message} Images moved so far are saved; click again to continue.` })
      setScan(await scanOldMedia().catch(() => scan))
    } finally {
      setProgress(null)
    }
  }

  if (result && (!scan || scan.count === 0)) {
    return (
      <div className="mb-4">
        <Banner kind={result.kind}>{result.text}</Banner>
      </div>
    )
  }
  if (!scan || scan.count === 0) return null
  return (
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-400/30 bg-amber-400/10 px-4 py-3 text-sm">
      <div>
        <b>{scan.count} image{scan.count === 1 ? ' is' : 's are'} still stored on Supabase.</b> Supabase's free plan only includes about 5 GB of
        image traffic a month. Move them to the CDN (free traffic, also compressed to WebP).
        {result && <div className={`mt-1 ${result.kind === 'error' ? 'text-red-300' : 'text-emerald-300'}`}>{result.text}</div>}
      </div>
      <button
        onClick={() => void run()}
        disabled={progress !== null}
        className="flex shrink-0 items-center gap-2 rounded-lg bg-brand px-4 py-2 font-semibold text-white hover:bg-brand-hover disabled:opacity-60"
      >
        {progress !== null ? <Loader2 size={16} className="animate-spin" /> : <CloudUpload size={16} />}
        {progress !== null ? `Moving… ${progress}` : 'Move images to the CDN'}
      </button>
    </div>
  )
}

/** Dọn kho: ảnh đã thay / gỡ trên CMS và file game của các bản đã xoá. Quét trước (chỉ đếm), xác nhận rồi mới xoá. */
function CleanupImages(): React.JSX.Element {
  const [busy, setBusy] = useState<'scan' | 'delete' | null>(null)
  const [plan, setPlan] = useState<CleanupPlan | null>(null)
  const [result, setResult] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null)
  const images = plan ? plan.cdn.unused + plan.supabasePaths.length : 0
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
      const r = await runCleanup(plan)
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
              {plan.supabasePaths.length > 0 && <>, including {plan.supabasePaths.length} old ones on Supabase</>}. Images in use (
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
