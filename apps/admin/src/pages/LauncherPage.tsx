import { useCallback, useEffect, useRef, useState, type DragEvent } from 'react'
import { CheckCircle2, FolderOpen, Loader2, Trash2, UploadCloud, X } from 'lucide-react'
import { Banner } from '../components/Form'
import { fmtBytes, fromDrop, fromFileList, type PickedBuild } from '../lib/releases'
import {
  deleteLauncherVersion,
  launcherInfo,
  pickLauncherBuild,
  publishLauncher,
  type LauncherBuild,
  type LauncherStage,
  type LauncherVersion
} from '../lib/launcher'

const STAGE_LABEL: Record<LauncherStage, string> = {
  verifying: 'Checking the installer',
  uploading: 'Uploading',
  publishing: 'Publishing'
}

/** Chỉ lấy file ở cấp trên cùng của thư mục build (bỏ qua win-unpacked/…). */
const topLevel = (b: PickedBuild): File[] => b.files.filter((f) => !f.path.includes('/')).map((f) => f.file)

export default function LauncherPage(): React.JSX.Element {
  const [current, setCurrent] = useState<string | null>(null)
  const [versions, setVersions] = useState<LauncherVersion[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState<string | null>(null)
  const [build, setBuild] = useState<LauncherBuild | null>(null)
  const [dragging, setDragging] = useState(false)
  const [busy, setBusy] = useState(false)
  const [progress, setProgress] = useState<{ stage: LauncherStage; done: number; total: number } | null>(null)
  const [deleting, setDeleting] = useState<string | null>(null)
  const abortRef = useRef<AbortController | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  const load = useCallback(async () => {
    try {
      const r = await launcherInfo()
      setCurrent(r.current)
      setVersions(r.versions)
    } catch (err) {
      setError((err as Error).message)
      setVersions([])
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  useEffect(() => {
    if (!busy) return
    const warn = (e: BeforeUnloadEvent): void => e.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [busy])

  const pick = async (files: File[]): Promise<void> => {
    setError(null)
    setDone(null)
    try {
      setBuild(await pickLauncherBuild(files))
    } catch (err) {
      setError((err as Error).message)
    }
  }

  const onDrop = async (e: DragEvent): Promise<void> => {
    e.preventDefault()
    setDragging(false)
    if (busy) return
    const items = e.dataTransfer.items
    const isFolder = [...items].some((i) => i.webkitGetAsEntry()?.isDirectory)
    try {
      await pick(isFolder ? topLevel(await fromDrop(items)) : [...e.dataTransfer.files])
    } catch (err) {
      setError((err as Error).message)
    }
  }

  const publish = async (): Promise<void> => {
    if (!build) return
    const ctrl = new AbortController()
    abortRef.current = ctrl
    setBusy(true)
    setError(null)
    try {
      await publishLauncher({
        build,
        current,
        signal: ctrl.signal,
        onProgress: (stage, d, total) => setProgress({ stage, done: d, total })
      })
      setDone(`Launcher ${build.version} is live. Installed launchers download it in the background and update on next restart.`)
      setBuild(null)
      await load()
    } catch (err) {
      setError((err as Error).name === 'AbortError' ? 'Cancelled. Players still get the previous version.' : (err as Error).message)
    } finally {
      setBusy(false)
      setProgress(null)
      abortRef.current = null
    }
  }

  const remove = async (v: string): Promise<void> => {
    if (
      !window.confirm(`Delete launcher ${v} from the CDN? Players still on ${v} will download the full update instead of only the changes.`)
    ) {
      return
    }
    setDeleting(v)
    setError(null)
    setDone(null)
    try {
      const r = await deleteLauncherVersion(v)
      setDone(`Deleted launcher ${v}. Freed ${fmtBytes(r.freedBytes)}.`)
      await load()
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setDeleting(null)
    }
  }

  const pct = progress?.total ? Math.min(100, (progress.done / progress.total) * 100) : 0

  return (
    <div className="mx-auto max-w-4xl p-8">
      <h1 className="font-display text-3xl font-bold">Launcher</h1>
      <div className="mb-6 text-sm text-muted">
        Current version: <span className="font-semibold text-white">{current ?? 'none yet'}</span>
      </div>

      <div className="mb-4 flex flex-col gap-2">
        {error && <Banner kind="error">{error}</Banner>}
        {done && <Banner kind="ok">{done}</Banner>}
      </div>

      <section className="mb-8 rounded-xl border border-line bg-panel p-5">
        <h2 className="mb-1 font-semibold">Publish a launcher update</h2>
        <p className="mb-4 text-sm text-muted">
          A developer builds the launcher with <code className="text-gold">npm.cmd run dist</code>. Drop the build folder here (it contains{' '}
          <code>latest.yml</code> and <code>OrostrideLauncher-Setup-x.y.z.exe</code>).
        </p>

        {!build && !busy && (
          <div
            onDragOver={(e) => {
              e.preventDefault()
              setDragging(true)
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => void onDrop(e)}
            className={`flex flex-col items-center gap-3 rounded-xl border-2 border-dashed px-6 py-10 text-center transition ${
              dragging ? 'border-brand bg-brand/10' : 'border-line'
            }`}
          >
            <UploadCloud size={32} className="text-muted" />
            <div className="font-medium">Drag the launcher build folder here</div>
            <button
              onClick={() => inputRef.current?.click()}
              className="mt-1 flex items-center gap-2 rounded-lg bg-white/10 px-4 py-2 text-sm font-semibold hover:bg-white/15"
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
                if (e.target.files?.length) void pick(topLevel(fromFileList(e.target.files)))
                e.target.value = ''
              }}
            />
          </div>
        )}

        {build && !busy && (
          <div className="flex flex-col gap-4">
            <div className="flex items-start justify-between rounded-lg bg-bg px-4 py-3">
              <div>
                <div className="font-medium">Orostride Launcher {build.version}</div>
                <div className="text-sm text-muted">
                  {build.exe.name} · {fmtBytes(build.exe.size)}
                  {!build.blockmap && ' · no .blockmap (players will download the full installer)'}
                </div>
              </div>
              <button onClick={() => setBuild(null)} className="rounded-md p-1.5 text-muted hover:bg-white/5 hover:text-white">
                <X size={16} />
              </button>
            </div>
            <div>
              <button
                onClick={() => void publish()}
                className="flex items-center gap-2 rounded-lg bg-brand px-5 py-2.5 font-semibold text-white hover:bg-brand-hover"
              >
                <UploadCloud size={16} /> Publish launcher {build.version}
              </button>
            </div>
          </div>
        )}

        {busy && (
          <div className="flex flex-col gap-3">
            <div className="flex items-center justify-between text-sm">
              <span className="flex items-center gap-2 font-medium">
                <Loader2 size={16} className="animate-spin text-brand" /> {progress ? STAGE_LABEL[progress.stage] : 'Starting'}
              </span>
              {progress?.total ? (
                <span className="text-muted">
                  {fmtBytes(progress.done)} / {fmtBytes(progress.total)}
                </span>
              ) : null}
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-white/10">
              <div
                className={`h-full bg-brand transition-[width] ${progress?.total ? '' : 'w-full animate-pulse'}`}
                style={progress?.total ? { width: `${pct}%` } : undefined}
              />
            </div>
            <div className="text-xs text-muted">Keep this tab open until it finishes.</div>
            <div>
              <button onClick={() => abortRef.current?.abort()} className="rounded-lg bg-white/10 px-4 py-2 text-sm hover:bg-white/15">
                Cancel
              </button>
            </div>
          </div>
        )}
      </section>

      <section>
        <h2 className="mb-3 font-semibold">Versions on the CDN</h2>
        {versions === null ? (
          <Loader2 className="animate-spin text-muted" />
        ) : versions.length === 0 ? (
          <div className="text-sm text-muted">Nothing published yet.</div>
        ) : (
          <div className="overflow-hidden rounded-xl border border-line">
            <table className="w-full text-sm">
              <thead className="bg-panel text-left text-xs text-muted uppercase">
                <tr>
                  <th className="px-4 py-2.5">Version</th>
                  <th className="px-4 py-2.5">Uploaded</th>
                  <th className="px-4 py-2.5">Size</th>
                  <th className="px-4 py-2.5" />
                </tr>
              </thead>
              <tbody>
                {versions.map((v) => (
                  <tr key={v.version} className="border-t border-line">
                    <td className="px-4 py-3 font-semibold">
                      {v.version}
                      {v.version === current && (
                        <span className="ml-2 inline-flex items-center gap-1 rounded-full bg-green-500/15 px-2 py-0.5 text-xs font-medium text-green-300">
                          <CheckCircle2 size={12} /> Current
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-muted">{new Date(v.uploaded).toLocaleString()}</td>
                    <td className="px-4 py-3 text-muted">{fmtBytes(v.size)}</td>
                    <td className="px-4 py-3 text-right">
                      {v.version !== current && (
                        <button
                          disabled={busy || deleting !== null}
                          onClick={() => void remove(v.version)}
                          title={`Delete ${v.version}`}
                          className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs text-muted hover:bg-red-500/15 hover:text-red-300 disabled:opacity-50"
                        >
                          {deleting === v.version ? <Loader2 size={12} className="animate-spin" /> : <Trash2 size={12} />}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="mt-2 text-xs text-muted">
          The launcher cannot roll back: installed launchers only move to a higher version. To fix a bad release, publish a new one.
        </p>
      </section>
    </div>
  )
}
