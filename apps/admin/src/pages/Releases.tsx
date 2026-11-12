import { useCallback, useEffect, useRef, useState, type DragEvent } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, CheckCircle2, FolderOpen, Loader2, RotateCcw, Trash2, UploadCloud, X } from 'lucide-react'
import { executableCandidates, nextPatch, VERSION_RE, compareVersions } from '@shared/publishRules'
import { Banner, Field, inputClass, Toggle } from '../components/Form'
import { errorText, supabase } from '../lib/supabase'
import {
  deleteAllReleases,
  deleteRelease,
  fmtBytes,
  fromDrop,
  fromFileList,
  listReleases,
  type CleanupResult,
  publishBuild,
  setLatest,
  type PickedBuild,
  type Progress,
  type ReleaseInfo
} from '../lib/releases'

const STAGE_LABEL: Record<Progress['stage'], string> = {
  hashing: 'Reading files',
  checking: 'Comparing with the CDN',
  uploading: 'Uploading changed files',
  publishing: 'Publishing',
  done: 'Done'
}

export default function Releases(): React.JSX.Element {
  const { id = '' } = useParams()
  const [title, setTitle] = useState(id)
  const [latest, setLatestVersion] = useState<string | null>(null)
  const [releases, setReleases] = useState<ReleaseInfo[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  const [build, setBuild] = useState<PickedBuild | null>(null)
  const [version, setVersion] = useState('')
  const [exe, setExe] = useState('')
  const [makeLatest, setMakeLatest] = useState(true)
  const [dragging, setDragging] = useState(false)
  const [progress, setProgress] = useState<Progress | null>(null)
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState<string | null>(null)
  const [switching, setSwitching] = useState<string | null>(null)
  const [confirmId, setConfirmId] = useState('')
  const abortRef = useRef<AbortController | null>(null)
  const startRef = useRef(0)
  const inputRef = useRef<HTMLInputElement>(null)

  const load = useCallback(async () => {
    try {
      const r = await listReleases(id)
      setLatestVersion(r.latest)
      setReleases(r.releases)
      return r
    } catch (err) {
      setError((err as Error).message)
      setReleases([])
      return null
    }
  }, [id])

  useEffect(() => {
    void supabase
      .from('games')
      .select('title')
      .eq('id', id)
      .single()
      .then(({ data, error: err }) => {
        if (err) setError(errorText(err))
        else setTitle((data as { title: string }).title)
      })
    void load()
  }, [id, load])

  // Đang upload mà đóng tab → hỏi lại.
  useEffect(() => {
    if (!busy) return
    const warn = (e: BeforeUnloadEvent): void => e.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [busy])

  const suggestVersion = (): string => {
    const all = (releases ?? []).map((r) => r.version).sort(compareVersions)
    return nextPatch(all[all.length - 1] ?? latest) || (all.length ? '' : '1.0.0')
  }

  const pick = (b: PickedBuild): void => {
    setError(null)
    setDone(null)
    setProgress(null)
    if (!b.files.length) return setError('That folder is empty.')
    const candidates = executableCandidates(b.files.map((f) => f.path))
    if (!candidates.length) return setError('No .exe found at the top of that folder. Pick the folder that contains the game .exe.')
    setBuild(b)
    setExe(candidates.length === 1 ? candidates[0]! : '')
    setVersion(suggestVersion())
  }

  const onDrop = async (e: DragEvent): Promise<void> => {
    e.preventDefault()
    setDragging(false)
    if (busy) return
    try {
      pick(await fromDrop(e.dataTransfer.items))
    } catch (err) {
      setError((err as Error).message)
    }
  }

  const publish = async (): Promise<void> => {
    if (!build) return
    setError(null)
    if (!VERSION_RE.test(version)) return setError('Version must look like 1.0.1')
    if (releases?.some((r) => r.version === version)) return setError(`Version ${version} already exists. Use a new number.`)
    if (!exe) return setError('Choose which .exe starts the game.')
    const ctrl = new AbortController()
    abortRef.current = ctrl
    startRef.current = 0
    setBusy(true)
    try {
      await publishBuild({
        gameId: id,
        version,
        executable: exe,
        build,
        makeLatest,
        signal: ctrl.signal,
        onProgress: (p) => {
          if (p.stage === 'uploading' && !startRef.current) startRef.current = Date.now()
          setProgress(p)
        }
      })
      setDone(
        makeLatest
          ? `${title} ${version} is live. Players will see the update within a few minutes.`
          : `${version} is uploaded but not live. Use "Make current" below when you are ready.`
      )
      setBuild(null)
      await load()
    } catch (err) {
      setError((err as Error).name === 'AbortError' ? 'Cancelled. Nothing was published.' : (err as Error).message)
      setProgress(null)
    } finally {
      setBusy(false)
      abortRef.current = null
    }
  }

  const makeCurrent = async (v: string): Promise<void> => {
    const goingBack = latest && compareVersions(v, latest) < 0
    const msg = goingBack
      ? `Roll back ${title} to ${v}? Players on ${latest} will be moved back to ${v}.`
      : `Make ${v} the current version of ${title}? Players will get it as an update.`
    if (!window.confirm(msg)) return
    setSwitching(v)
    setError(null)
    try {
      await setLatest(id, v)
      setDone(`${title} is now on ${v}.`)
      await load()
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setSwitching(null)
    }
  }

  const cleanupText = (r: CleanupResult): string =>
    r.deletedFiles
      ? `Freed ${fmtBytes(r.freedBytes)} (${r.deletedFiles} file${r.deletedFiles > 1 ? 's' : ''}).`
      : r.keptRecent
        ? `Some files were uploaded less than an hour ago and were kept. Use Clean up storage on the Games page to remove them now.`
        : 'No files to free: they are still used by other versions.'

  const removeVersion = async (v: string): Promise<void> => {
    if (!window.confirm(`Delete ${title} ${v}? You won't be able to roll back to it. Players are not affected.`)) return
    setSwitching(`del:${v}`)
    setError(null)
    setDone(null)
    try {
      const r = await deleteRelease(id, v)
      setDone(`Deleted ${v}. ${cleanupText(r)}`)
      await load()
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setSwitching(null)
    }
  }

  const removeAll = async (): Promise<void> => {
    setSwitching('del:all')
    setError(null)
    setDone(null)
    try {
      const r = await deleteAllReleases(id)
      const { error: err } = await supabase.from('games').update({ published: false }).eq('id', id)
      setDone(
        `Deleted ${r.deletedVersions} version(s). ${cleanupText(r)} ` +
          (err ? `Could not hide the game: ${errorText(err)}` : 'The game is now hidden from the Store.')
      )
      setConfirmId('')
      await load()
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setSwitching(null)
    }
  }

  const candidates = build ? executableCandidates(build.files.map((f) => f.path)) : []
  const pct = progress && progress.totalBytes ? Math.min(100, (progress.doneBytes / progress.totalBytes) * 100) : 0
  const speed =
    progress?.stage === 'uploading' && startRef.current ? progress.doneBytes / Math.max(0.5, (Date.now() - startRef.current) / 1000) : 0

  return (
    <div className="mx-auto max-w-4xl p-8">
      <div className="mb-6 flex items-center gap-3">
        <Link to={`/games/${id}`} className="rounded-lg p-2 text-muted hover:bg-white/5 hover:text-white">
          <ArrowLeft size={18} />
        </Link>
        <div>
          <h1 className="font-display text-2xl font-bold">{title} · Releases</h1>
          <div className="text-sm text-muted">
            Current version: <span className="font-semibold text-white">{latest ?? 'none yet'}</span>
          </div>
        </div>
      </div>

      <div className="mb-4 flex flex-col gap-2">
        {error && <Banner kind="error">{error}</Banner>}
        {done && <Banner kind="ok">{done}</Banner>}
      </div>

      {/* ---- Đăng bản mới ---- */}
      <section className="mb-8 rounded-xl border border-line bg-panel p-5">
        <h2 className="mb-4 font-semibold">Publish a new build</h2>

        {!build && !busy && (
          <div
            onDragOver={(e) => {
              e.preventDefault()
              setDragging(true)
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => void onDrop(e)}
            className={`flex flex-col items-center gap-3 rounded-xl border-2 border-dashed px-6 py-12 text-center transition ${
              dragging ? 'border-brand bg-brand/10' : 'border-line'
            }`}
          >
            <UploadCloud size={36} className="text-muted" />
            <div className="font-medium">Drag the Unity build folder here</div>
            <div className="text-sm text-muted">The folder that contains the game .exe and the _Data folder</div>
            <button
              onClick={() => inputRef.current?.click()}
              className="mt-2 flex items-center gap-2 rounded-lg bg-white/10 px-4 py-2 text-sm font-semibold hover:bg-white/15"
            >
              <FolderOpen size={16} /> Choose folder
            </button>
            <input
              ref={inputRef}
              type="file"
              className="hidden"
              // @ts-expect-error: thuộc tính chọn thư mục chưa có trong kiểu React
              webkitdirectory=""
              onChange={(e) => {
                if (e.target.files?.length) pick(fromFileList(e.target.files))
                e.target.value = ''
              }}
            />
          </div>
        )}

        {build && !busy && (
          <div className="flex flex-col gap-4">
            <div className="flex items-start justify-between rounded-lg bg-bg px-4 py-3">
              <div>
                <div className="font-medium">{build.rootName}</div>
                <div className="text-sm text-muted">
                  {build.files.length} files · {fmtBytes(build.totalSize)}
                  {build.skipped.length > 0 && <> · skipped {build.skipped.join(', ')}</>}
                </div>
              </div>
              <button
                onClick={() => setBuild(null)}
                title="Choose another folder"
                className="rounded-md p-1.5 text-muted hover:bg-white/5 hover:text-white"
              >
                <X size={16} />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <Field label="Version" hint={latest ? `Current version is ${latest}` : 'First release'}>
                <input value={version} onChange={(e) => setVersion(e.target.value.trim())} className={inputClass} placeholder="1.0.1" />
              </Field>
              <Field label="Game executable">
                {candidates.length === 1 ? (
                  <input value={exe} disabled className={inputClass} />
                ) : (
                  <select value={exe} onChange={(e) => setExe(e.target.value)} className={inputClass}>
                    <option value="">Choose…</option>
                    {candidates.map((c) => (
                      <option key={c}>{c}</option>
                    ))}
                  </select>
                )}
              </Field>
            </div>
            <Toggle
              label="Make it the current version right away"
              hint="Off: upload now, release later from the list below (good for testing first)."
              checked={makeLatest}
              onChange={setMakeLatest}
            />
            <div>
              <button
                onClick={() => void publish()}
                className="flex items-center gap-2 rounded-lg bg-brand px-5 py-2.5 font-semibold text-white hover:bg-brand-hover"
              >
                <UploadCloud size={16} /> Publish {version}
              </button>
            </div>
          </div>
        )}

        {busy && progress && (
          <div className="flex flex-col gap-3">
            <div className="flex items-center justify-between text-sm">
              <span className="flex items-center gap-2 font-medium">
                <Loader2 size={16} className="animate-spin text-brand" /> {STAGE_LABEL[progress.stage]}
              </span>
              <span className="text-muted">
                {progress.stage === 'hashing' &&
                  `${progress.doneFiles}/${progress.totalFiles} files · ${fmtBytes(progress.doneBytes)} / ${fmtBytes(progress.totalBytes)}`}
                {progress.stage === 'uploading' &&
                  `${fmtBytes(progress.doneBytes)} / ${fmtBytes(progress.totalBytes)}${speed ? ` · ${fmtBytes(speed)}/s` : ''}`}
              </span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-white/10">
              <div
                className={`h-full bg-brand transition-[width] ${progress.stage === 'checking' || progress.stage === 'publishing' ? 'w-full animate-pulse' : ''}`}
                style={progress.stage === 'hashing' || progress.stage === 'uploading' ? { width: `${pct}%` } : undefined}
              />
            </div>
            {progress.reusedFiles !== undefined && (
              <div className="text-sm text-muted">
                Uploading {progress.totalFiles} changed file(s). Reusing {progress.reusedFiles} unchanged file(s) (
                {fmtBytes(progress.reusedBytes ?? 0)}) already on the CDN.
              </div>
            )}
            <div className="text-xs text-muted">Keep this tab open until it finishes.</div>
            <div>
              <button onClick={() => abortRef.current?.abort()} className="rounded-lg bg-white/10 px-4 py-2 text-sm hover:bg-white/15">
                Cancel
              </button>
            </div>
          </div>
        )}
        {busy && !progress && <Loader2 className="animate-spin text-muted" />}
      </section>

      {/* ---- Danh sách phiên bản ---- */}
      <section>
        <h2 className="mb-3 font-semibold">All versions</h2>
        {releases === null ? (
          <Loader2 className="animate-spin text-muted" />
        ) : releases.length === 0 ? (
          <div className="text-sm text-muted">Nothing published yet.</div>
        ) : (
          <div className="overflow-hidden rounded-xl border border-line">
            <table className="w-full text-sm">
              <thead className="bg-panel text-left text-xs text-muted uppercase">
                <tr>
                  <th className="px-4 py-2.5">Version</th>
                  <th className="px-4 py-2.5">Published</th>
                  <th className="px-4 py-2.5">Size</th>
                  <th className="px-4 py-2.5">By</th>
                  <th className="px-4 py-2.5" />
                </tr>
              </thead>
              <tbody>
                {releases.map((r) => (
                  <tr key={r.version} className="border-t border-line">
                    <td className="px-4 py-3 font-semibold">
                      {r.version}
                      {r.version === latest && (
                        <span className="ml-2 inline-flex items-center gap-1 rounded-full bg-green-500/15 px-2 py-0.5 text-xs font-medium text-green-300">
                          <CheckCircle2 size={12} /> Current
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-muted">{r.createdAt ? new Date(r.createdAt).toLocaleString() : '—'}</td>
                    <td className="px-4 py-3 text-muted">
                      {r.totalSize !== null ? fmtBytes(r.totalSize) : '—'}
                      {r.fileCount !== null && ` · ${r.fileCount} files`}
                    </td>
                    <td className="px-4 py-3 text-muted">{r.publishedBy ?? '—'}</td>
                    <td className="px-4 py-3 text-right">
                      {r.version !== latest && (
                        <div className="inline-flex gap-2">
                          <button
                            disabled={busy || switching !== null}
                            onClick={() => void makeCurrent(r.version)}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-white/10 px-3 py-1.5 text-xs font-semibold hover:bg-white/15 disabled:opacity-50"
                          >
                            {switching === r.version ? <Loader2 size={12} className="animate-spin" /> : <RotateCcw size={12} />}
                            {latest && compareVersions(r.version, latest) < 0 ? 'Roll back to this' : 'Make current'}
                          </button>
                          <button
                            disabled={busy || switching !== null}
                            onClick={() => void removeVersion(r.version)}
                            title={`Delete ${r.version}`}
                            className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs text-muted hover:bg-red-500/15 hover:text-red-300 disabled:opacity-50"
                          >
                            {switching === `del:${r.version}` ? <Loader2 size={12} className="animate-spin" /> : <Trash2 size={12} />}
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="mt-2 text-xs text-muted">
          Tip: keep the last 2–3 versions so you can roll back. Deleting a version also removes files no other version uses.
        </p>
      </section>

      {/* ---- Vùng nguy hiểm ---- */}
      {releases && releases.length > 0 && (
        <section className="mt-10 rounded-xl border border-red-500/30 p-5">
          <h2 className="mb-1 font-semibold text-red-300">Delete all builds</h2>
          <p className="mb-4 text-sm text-muted">
            Removes every version of {title} from the CDN and hides the game from the Store. Players who already installed it keep their
            copy but can no longer download, repair or update it. The game page and who owns it are kept, so you can publish again later.
          </p>
          <div className="flex items-center gap-2">
            <input
              value={confirmId}
              onChange={(e) => setConfirmId(e.target.value)}
              placeholder={`Type ${id} to confirm`}
              className={`${inputClass} max-w-xs`}
            />
            <button
              disabled={confirmId !== id || busy || switching !== null}
              onClick={() => void removeAll()}
              className="flex items-center gap-2 rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-500 disabled:opacity-40"
            >
              {switching === 'del:all' ? <Loader2 size={14} className="animate-spin" /> : <Trash2 size={14} />} Delete all builds
            </button>
          </div>
        </section>
      )}
    </div>
  )
}
