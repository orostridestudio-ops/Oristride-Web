import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ExternalLink, FolderOpen, HardDrive, Heart, Monitor, Moon, RefreshCw, Sun } from 'lucide-react'
import type { AppInfo, AppSettings, LauncherUpdate, UpdateCheckResult } from '@shared/ipc'
import { useCatalog } from '../state/catalog'
import { GameArt } from '../components/GameArt'
import { formatBytes } from '../lib/format'
import { isBusy } from '../lib/installStatus'
import { useUninstall } from '../lib/useUninstall'
import { SUPPORT_URL } from '../lib/links'
import { getThemePref, setThemePref, type ThemePref } from '../lib/theme'

export default function Settings(): React.JSX.Element {
  const [info, setInfo] = useState<AppInfo | null>(null)
  const [settings, setSettings] = useState<AppSettings | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [update, setUpdate] = useState<LauncherUpdate>({ status: 'idle' })
  const [checking, setChecking] = useState(false)
  const [checkResult, setCheckResult] = useState<UpdateCheckResult | null>(null)
  const { games, installs } = useCatalog()
  const uninstall = useUninstall()

  const installedGames = games.filter((g) => installs[g.id]?.installedVersion)
  // Đọc lại dung lượng trống khi danh sách game đã cài thay đổi (không phải mỗi tick tiến trình).
  const installedKey = installedGames.map((g) => `${g.id}@${installs[g.id]?.installedVersion}`).join(',')

  useEffect(() => {
    void window.launcher.app.info().then(setInfo)
    void window.launcher.settings.get().then(setSettings)
  }, [installedKey])

  useEffect(() => {
    void window.launcher.app.updateState().then(setUpdate)
    return window.launcher.app.onUpdateChanged(setUpdate)
  }, [])

  const checkNow = async (): Promise<void> => {
    setChecking(true)
    setCheckResult(await window.launcher.app.checkUpdate())
    setChecking(false)
  }

  const updateText =
    update.status === 'ready'
      ? `Version ${update.version} is ready. Restart to finish updating.`
      : update.status === 'downloading'
        ? `Downloading version ${update.version ?? ''}… ${Math.round((update.progress ?? 0) * 100)}%`
        : checking
          ? 'Checking for updates…'
          : !info?.isPackaged
            ? 'Updates are only checked in the installed launcher.'
            : checkResult?.result === 'up-to-date'
              ? 'You have the latest version.'
              : checkResult?.result === 'error'
                ? (checkResult.message ?? 'Could not check for updates.')
                : 'Updates download automatically in the background.'

  const totalInstalled = installedGames.reduce((s, g) => s + (installs[g.id]?.installedSize ?? 0), 0)
  const closeToTray = settings?.closeToTray ?? true

  return (
    <div className="mx-auto max-w-3xl px-8 pt-8 pb-12">
      <h1 className="mb-6 font-display text-4xl font-black tracking-tight">Settings</h1>

      <Section title="Downloads" description="New games are installed here. Games you already installed stay where they are.">
        <div className="flex gap-3">
          <input
            readOnly
            value={settings?.installRoot ?? ''}
            className="flex-1 rounded-lg border border-line bg-bg px-3 py-2 text-sm text-muted"
          />
          <button
            onClick={() => void window.launcher.settings.chooseInstallRoot().then(setSettings)}
            className="rounded-lg bg-fg/10 px-4 text-sm hover:bg-fg/20"
          >
            Change folder
          </button>
        </div>
        <div className="mt-3 flex items-center gap-2 text-xs text-muted">
          <HardDrive size={14} />
          {settings?.freeBytes != null ? formatBytes(settings.freeBytes) : '—'} free on this drive
        </div>
      </Section>

      <Section title="Appearance">
        <ThemePicker />
      </Section>

      <Section title="General">
        <label className="flex cursor-pointer items-start gap-3">
          <button
            type="button"
            role="switch"
            aria-checked={closeToTray}
            onClick={() => void window.launcher.settings.update({ closeToTray: !closeToTray }).then(setSettings)}
            className={`relative mt-0.5 h-5 w-9 shrink-0 rounded-full transition ${closeToTray ? 'bg-brand' : 'bg-fg/15'}`}
          >
            <span className={`absolute top-0.5 size-4 rounded-full bg-white shadow transition-all ${closeToTray ? 'left-[18px]' : 'left-0.5'}`} />
          </button>
          <span>
            <span className="block text-sm font-medium">Minimize to system tray when closing the window</span>
            <span className="block text-xs leading-relaxed text-muted">
              Keeps the launcher running in the background so it can notify you about updates. While a game is downloading, the launcher
              always stays in the tray until the download finishes. To quit, use the account menu → Quit, or right-click the tray icon.
            </span>
          </span>
        </label>
      </Section>

      <Section title="Installed games" aside={`${formatBytes(totalInstalled)} total`}>
        {installedGames.length === 0 && <p className="text-sm text-muted">No games installed yet.</p>}
        <ul className="flex flex-col divide-y divide-line">
          {installedGames.map((g) => {
            const s = installs[g.id]!
            const busy = isBusy(s.status) || s.status === 'running'
            return (
              <li key={g.id} className="flex items-center gap-4 py-3">
                <GameArt game={g} variant="icon" className="size-10 shrink-0 rounded-lg" />
                <div className="min-w-0 flex-1">
                  <Link to={`/games/${g.id}`} className="font-medium hover:underline">
                    {g.title}
                  </Link>
                  <div className="truncate text-xs text-muted" title={s.installPath}>
                    v{s.installedVersion} · {formatBytes(s.installedSize ?? 0)} · {s.installPath}
                  </div>
                </div>
                <button
                  title="Open install folder"
                  aria-label="Open install folder"
                  onClick={() => void window.launcher.install.openFolder(g.id)}
                  className="rounded-lg p-2 text-muted hover:bg-fg/10 hover:text-fg"
                >
                  <FolderOpen size={16} />
                </button>
                <button
                  disabled={busy}
                  onClick={() => {
                    setError(null)
                    void uninstall(g, s.installPath).then((r) => !r.ok && setError(r.error))
                  }}
                  className="rounded-lg px-3 py-1.5 text-sm text-red-300 hover:bg-red-500/15 disabled:opacity-40"
                >
                  Uninstall
                </button>
              </li>
            )
          })}
        </ul>
        {error && <div className="mt-3 rounded-lg bg-red-500/15 px-3 py-2 text-xs text-red-300">{error}</div>}
      </Section>

      <Section
        title="Support Orostride"
        description="Enjoying our games? Tips help us spend more time making them and keep the servers running."
      >
        <a
          href={SUPPORT_URL}
          target="_blank"
          rel="noopener"
          className="inline-flex items-center gap-2 rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-on-brand hover:bg-brand-hover"
        >
          <Heart size={15} /> Support us on Ko-fi <ExternalLink size={14} className="opacity-70" />
        </a>
      </Section>

      <Section title="About">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-sm">
              Orostride Launcher <span className="font-semibold">{info?.version ?? '…'}</span>
              {info && !info.isPackaged && <span className="text-muted"> · Development build</span>}
            </div>
            <div className="mt-1 text-xs text-muted">{updateText}</div>
          </div>
          {update.status === 'ready' ? (
            <button
              onClick={() => window.launcher.app.installUpdate()}
              className="flex items-center gap-2 rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-on-brand hover:bg-brand-hover"
            >
              <RefreshCw size={14} /> Restart to update
            </button>
          ) : (
            <button
              disabled={checking || update.status === 'downloading' || !info?.isPackaged}
              onClick={() => void checkNow()}
              className="flex items-center gap-2 rounded-lg bg-fg/10 px-4 py-2 text-sm font-semibold hover:bg-fg/15 disabled:opacity-50"
            >
              <RefreshCw size={14} className={checking ? 'animate-spin' : ''} /> Check for updates
            </button>
          )}
        </div>
        <div className="mt-3 text-xs text-muted">Game server: {info?.cdnUrl}</div>
      </Section>
    </div>
  )
}

const THEMES: { value: ThemePref; label: string; Icon: typeof Sun }[] = [
  { value: 'system', label: 'Match Windows', Icon: Monitor },
  { value: 'dark', label: 'Dark', Icon: Moon },
  { value: 'light', label: 'Light', Icon: Sun }
]

function ThemePicker(): React.JSX.Element {
  const [pref, setPref] = useState<ThemePref>(getThemePref)
  return (
    <div role="radiogroup" aria-label="Theme" className="inline-flex gap-1 rounded-xl border border-line bg-bg p-1">
      {THEMES.map(({ value, label, Icon }) => (
        <button
          key={value}
          role="radio"
          aria-checked={pref === value}
          onClick={() => {
            setThemePref(value)
            setPref(value)
          }}
          className={`flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition ${
            pref === value ? 'bg-panel-2 text-fg shadow-sm ring-1 ring-line' : 'text-muted hover:text-fg'
          }`}
        >
          <Icon size={15} /> {label}
        </button>
      ))}
    </div>
  )
}

function Section(props: { title: string; description?: string; aside?: string; children: React.ReactNode }): React.JSX.Element {
  return (
    <section className="mb-6 rounded-xl border border-line bg-panel p-5">
      <div className="mb-3 flex items-baseline justify-between gap-4">
        <h2 className="font-semibold">{props.title}</h2>
        {props.aside && <span className="text-xs text-muted">{props.aside}</span>}
      </div>
      {props.description && <p className="-mt-1 mb-4 text-sm text-muted">{props.description}</p>}
      {props.children}
    </section>
  )
}
