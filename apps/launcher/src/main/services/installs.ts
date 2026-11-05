import { spawn, type ChildProcess } from 'node:child_process'
import { mkdir, rm, rmdir, stat, unlink } from 'node:fs/promises'
import { join, parse, resolve } from 'node:path'
import { app, BrowserWindow, shell } from 'electron'
import type { InstallState } from '@shared/catalog'
import type { ActionResult, InstallOptions, InstallPlan } from '@shared/ipc'
import { IPC } from '@shared/ipc'
import { notifyIfAway, setTaskbarProgress } from './shell'
import type { GameManifest } from '@shared/manifest'
import { ensureFresh, getGame, getGames, getLatestManifest, setLatestManifest } from './catalog'
import { CdnError, fetchLatest, fetchManifest } from './cdn'
import { PatchJob, isAbortError, type PatchProgress } from './patcher'
import { META_DIR, folderNameFor, safeJoin } from './paths'
import {
  getRecord,
  readInstalledManifest,
  removeRecord,
  setRecord,
  writeInstalledManifest,
  type InstallRecord
} from './registry'
import { freeBytesAt, getInstallRoot } from './settings'
import { getAccessToken } from './auth'

type JobKind = 'install' | 'verify'

interface ActiveJob {
  job: PatchJob
  kind: JobKind
  installPath: string
  isFreshInstall: boolean
  cancelRequested: boolean
  /** Tạo shortcut ngoài Desktop khi cài xong (người chơi chọn trong hộp thoại cài đặt). */
  desktopShortcut: boolean
  state: InstallState
}

/** Job đang chạy, theo game. */
const active = new Map<string, ActiveJob>()
/** Job đã dừng (tạm dừng hoặc lỗi) và có thể tiếp tục, theo game. */
const halted = new Map<string, InstallState & { installPath: string; isFreshInstall: boolean; desktopShortcut: boolean }>()
/** Game đang chạy (process con của launcher). */
const running = new Map<string, ChildProcess>()

const ok: ActionResult = { ok: true }
const fail = (error: string): ActionResult => ({ ok: false, error })

function broadcast(state: InstallState): void {
  for (const win of BrowserWindow.getAllWindows()) win.webContents.send(IPC.installStateChanged, state)
  updateTaskbar()
}

/** Thanh tiến trình trên taskbar = tổng tiến trình các game đang tải / tạm dừng / lỗi. */
function updateTaskbar(): void {
  const jobs = [...active.values()].map((a) => a.state)
  const stopped = [...halted.values()]
  const all = [...jobs, ...stopped]
  if (all.length === 0) return setTaskbarProgress(-1)
  const total = all.reduce((s, x) => s + (x.bytesTotal ?? 0), 0)
  const done = all.reduce((s, x) => s + (x.bytesDone ?? 0), 0)
  const progress = total > 0 ? done / total : 0.01
  const mode = jobs.length > 0 ? 'normal' : stopped.some((x) => x.status === 'error') ? 'error' : 'paused'
  setTaskbarProgress(progress, mode)
}

/** Tên các game đang tải (dùng khi đóng cửa sổ / thoát launcher). */
export function activeDownloadTitles(): string[] {
  return [...active.values()].filter((a) => a.kind === 'install').map((a) => a.state.gameId)
}

async function baseState(gameId: string): Promise<InstallState> {
  const rec = await getRecord(gameId)
  const latest = getLatestManifest(gameId)
  if (!rec) return { gameId, status: 'not-installed', latestVersion: latest?.version }
  return {
    gameId,
    status: latest && latest.version !== rec.version ? 'update-available' : 'installed',
    installedVersion: rec.version,
    latestVersion: latest?.version,
    installPath: rec.installPath,
    installedSize: rec.size,
    lastPlayedAt: rec.lastPlayedAt
  }
}

export async function getState(gameId: string): Promise<InstallState> {
  const a = active.get(gameId)
  if (a) return a.state
  const base = await baseState(gameId)
  if (running.has(gameId)) return { ...base, status: 'running' }
  const h = halted.get(gameId)
  if (h) {
    const { installPath: _p, isFreshInstall: _f, desktopShortcut: _d, ...state } = h
    return { ...base, ...state, installedVersion: base.installedVersion, installedSize: base.installedSize }
  }
  return base
}

async function publish(gameId: string): Promise<void> {
  broadcast(await getState(gameId))
}

/** Đã báo "có bản cập nhật" cho phiên bản nào (mỗi phiên bản chỉ báo 1 lần mỗi lần mở launcher). */
const notifiedUpdates = new Set<string>()

export async function getInstallStates(): Promise<InstallState[]> {
  await ensureFresh()
  const games = await getGames()
  const states = await Promise.all(games.map((g) => getState(g.id)))
  for (const s of states) {
    const key = `${s.gameId}@${s.latestVersion}`
    if (s.status === 'update-available' && !notifiedUpdates.has(key)) {
      notifiedUpdates.add(key)
      const title = games.find((g) => g.id === s.gameId)?.title ?? s.gameId
      notifyIfAway(`Update available for ${title}`, `Version ${s.latestVersion} is ready to download.`, `/games/${s.gameId}`)
    }
  }
  return states
}

async function titleOf(gameId: string): Promise<string> {
  return (await getGame(gameId))?.title ?? gameId
}

/**
 * Shortcut ngoài Desktop: chạy launcher với --oro-launch=<gameId> (không chạy thẳng exe game),
 * để launcher kiểm tra cập nhật và truyền token đăng nhập như khi bấm CHƠI.
 */
async function createDesktopShortcut(gameId: string, installPath: string, manifest: GameManifest): Promise<string | undefined> {
  if (process.platform !== 'win32') return undefined
  const title = await titleOf(gameId)
  const link = join(app.getPath('desktop'), `${folderNameFor(title)}.lnk`)
  // Bản dev: electron.exe cần đường dẫn app trước tham số.
  const args = [...(process.defaultApp ? [`"${app.getAppPath()}"`] : []), `--oro-launch=${gameId}`].join(' ')
  const ok = shell.writeShortcutLink(link, 'create', {
    target: process.execPath,
    args,
    cwd: installPath,
    icon: safeJoin(installPath, manifest.executable),
    iconIndex: 0,
    description: `Play ${title} via Orostride Launcher`
  })
  return ok ? link : undefined
}

function phaseToStatus(p: PatchProgress): InstallState['status'] {
  if (p.phase === 'checking') return 'verifying'
  if (p.phase === 'installing') return 'installing'
  return 'downloading'
}

function friendlyError(err: unknown): string {
  if (err instanceof CdnError) return err.message
  const e = err as NodeJS.ErrnoException
  if (e?.code === 'EPERM' || e?.code === 'EACCES') return `No permission to write to the install folder (${e.path ?? ''}). Choose another folder.`
  if (e?.code === 'ENOSPC') return 'The disk is full.'
  if (e?.message?.includes('fetch failed')) return 'Lost connection to the game server.'
  return e?.message ?? String(err)
}

async function runJob(
  gameId: string,
  kind: JobKind,
  installPath: string,
  isFreshInstall: boolean,
  target: GameManifest,
  installed: GameManifest | null,
  desktopShortcut = false
): Promise<void> {
  const prev = await baseState(gameId)
  const entry: ActiveJob = {
    kind,
    installPath,
    isFreshInstall,
    cancelRequested: false,
    desktopShortcut,
    state: { ...prev, status: 'verifying', job: kind, progress: 0 },
    job: new PatchJob({
      installPath,
      target,
      installed,
      fullVerify: kind === 'verify',
      onProgress: (p) => {
        entry.state = {
          ...entry.state,
          status: phaseToStatus(p),
          bytesDone: p.bytesDone,
          bytesTotal: p.bytesTotal,
          progress: p.bytesTotal > 0 ? Math.min(1, p.bytesDone / p.bytesTotal) : 0,
          speed: p.speed,
          error: undefined
        }
        broadcast(entry.state)
      }
    })
  }
  active.set(gameId, entry)
  halted.delete(gameId)
  broadcast(entry.state)

  try {
    const result = await entry.job.run()
    await writeInstalledManifest(installPath, target)
    const prevRec = await getRecord(gameId)
    let shortcutPath = prevRec?.shortcutPath
    if (desktopShortcut && !shortcutPath) {
      shortcutPath = await createDesktopShortcut(gameId, installPath, target).catch(() => undefined)
    }
    const rec: InstallRecord = {
      gameId,
      version: target.version,
      installPath,
      size: target.totalSize,
      installedAt: new Date().toISOString(),
      shortcutPath,
      lastPlayedAt: prevRec?.lastPlayedAt
    }
    await setRecord(rec)
    console.log(`[installs] ${gameId} ${kind} done:`, result)
    const title = await titleOf(gameId)
    if (kind === 'install') {
      notifyIfAway(isFreshInstall ? `${title} is ready to play` : `${title} has been updated`, `Version ${target.version} — click to open.`, `/games/${gameId}`)
    } else if (result.repairedFiles > 0) {
      notifyIfAway(`${title} repaired`, `Re-downloaded ${result.repairedFiles} missing or corrupted file(s).`, `/games/${gameId}`)
    }
  } catch (err) {
    if (isAbortError(err) && entry.cancelRequested) {
      await cleanupCancelled(installPath, isFreshInstall)
    } else if (isAbortError(err)) {
      halted.set(gameId, { ...entry.state, status: 'paused', speed: 0, installPath, isFreshInstall, desktopShortcut })
    } else {
      console.error(`[installs] ${gameId} ${kind} failed:`, err)
      const message = friendlyError(err)
      halted.set(gameId, {
        ...entry.state,
        status: 'error',
        speed: 0,
        error: message,
        installPath,
        isFreshInstall,
        desktopShortcut
      })
      notifyIfAway(`Couldn't download ${await titleOf(gameId)}`, message, `/games/${gameId}`)
    }
  } finally {
    active.delete(gameId)
    await publish(gameId)
  }
}

/** Huỷ: xoá file tạm. Nếu là cài mới thì xoá luôn thư mục game (khi nó chỉ còn rỗng). */
async function cleanupCancelled(installPath: string, isFreshInstall: boolean): Promise<void> {
  await rm(join(installPath, META_DIR, 'staging'), { recursive: true, force: true })
  if (isFreshInstall) {
    await rmdir(join(installPath, META_DIR)).catch(() => undefined)
    await rmdir(installPath).catch(() => undefined)
  }
}

/** Thông tin cho hộp thoại cài đặt: chỗ cài, dung lượng cần, dung lượng trống. */
export async function prepareInstall(gameId: string, installRoot?: string): Promise<InstallPlan> {
  const game = await getGame(gameId)
  const root = installRoot || (await getInstallRoot())
  const installPath = join(root, folderNameFor(game?.title ?? gameId))
  let required: number | null = getLatestManifest(gameId)?.totalSize ?? null
  if (required === null) {
    try {
      const m = await fetchManifest(await fetchLatest(gameId))
      setLatestManifest(m)
      required = m.totalSize
    } catch {
      required = null
    }
  }
  return { installRoot: root, installPath, requiredBytes: required, freeBytes: await freeBytesAt(root) }
}

export async function startInstall(gameId: string, options: InstallOptions = {}): Promise<ActionResult> {
  if (active.has(gameId)) return ok
  if (running.has(gameId)) return fail('The game is running. Close it first.')
  if (halted.get(gameId)?.job === 'verify') return verifyGame(gameId)

  const game = await getGame(gameId)
  if (!game) return fail('Game not found.')
  if (options.installRoot !== undefined && (typeof options.installRoot !== 'string' || options.installRoot.length > 260)) {
    return fail('Invalid install folder.')
  }
  // Chỉ cài game đã có trong Library. Game đã cài từ trước (hoặc đang tải dở) thì vẫn cập nhật / tải tiếp được.
  if (!game.owned && !(await getRecord(gameId)) && !halted.has(gameId)) {
    return fail(game.isFree ? 'Add this game to your library first.' : 'You don\'t own this game yet.')
  }

  let target: GameManifest
  try {
    target = await fetchManifest(await fetchLatest(gameId))
    setLatestManifest(target)
  } catch (err) {
    return fail(friendlyError(err))
  }

  const rec = await getRecord(gameId)
  const h = halted.get(gameId)
  const installPath =
    rec?.installPath ?? h?.installPath ?? join(options.installRoot || (await getInstallRoot()), folderNameFor(game.title))
  const desktopShortcut = h?.desktopShortcut ?? options.desktopShortcut === true
  if (rec && rec.version === target.version && !halted.has(gameId)) {
    await publish(gameId)
    return ok
  }

  try {
    await mkdir(installPath, { recursive: true })
  } catch (err) {
    return fail(friendlyError(err))
  }
  const installed = rec ? await readInstalledManifest(installPath) : null
  void runJob(gameId, 'install', installPath, !rec, target, installed, desktopShortcut)
  return ok
}

export async function verifyGame(gameId: string): Promise<ActionResult> {
  if (active.has(gameId)) return fail('The game is already downloading or being verified.')
  if (running.has(gameId)) return fail('The game is running. Close it first.')
  const rec = await getRecord(gameId)
  if (!rec) return fail('The game is not installed.')
  const installed = await readInstalledManifest(rec.installPath)
  if (!installed) return fail('Install information is missing. Uninstall and reinstall the game.')
  void runJob(gameId, 'verify', rec.installPath, false, installed, installed)
  return ok
}

export async function pauseInstall(gameId: string): Promise<ActionResult> {
  active.get(gameId)?.job.abort()
  return ok
}

export async function cancelInstall(gameId: string): Promise<ActionResult> {
  const a = active.get(gameId)
  if (a) {
    a.cancelRequested = true
    a.job.abort()
    return ok
  }
  const h = halted.get(gameId)
  if (h) {
    await cleanupCancelled(h.installPath, h.isFreshInstall)
    halted.delete(gameId)
    await publish(gameId)
  }
  return ok
}

/** Gỡ game. Giao diện đã hỏi xác nhận (hộp thoại của launcher) trước khi gọi. */
export async function uninstallGame(gameId: string): Promise<ActionResult> {
  if (active.has(gameId)) return fail('Stop the download before uninstalling.')
  if (running.has(gameId)) return fail('The game is running. Close it first.')
  const rec = await getRecord(gameId)
  if (!rec) return fail('The game is not installed.')

  // An toàn: chỉ xoá thư mục do launcher cài (có .oro/manifest.json), không bao giờ xoá gốc ổ đĩa
  // hay chính thư mục cha chứa mọi game.
  const target = resolve(rec.installPath)
  const isRoot = parse(target).root === target
  const isInstallRoot = target === resolve(await getInstallRoot())
  const hasMarker = await stat(join(target, META_DIR, 'manifest.json')).then(
    () => true,
    () => false
  )
  if (isRoot || isInstallRoot) return fail(`Refusing to delete folder ${target}.`)
  if (hasMarker) {
    try {
      await rm(target, { recursive: true, force: true, maxRetries: 3 })
    } catch (err) {
      return fail(friendlyError(err))
    }
  }
  if (rec.shortcutPath) await unlink(rec.shortcutPath).catch(() => undefined)
  await removeRecord(gameId)
  halted.delete(gameId)
  await publish(gameId)
  return ok
}

export async function openInstallFolder(gameId: string): Promise<ActionResult> {
  const rec = await getRecord(gameId)
  if (!rec) return fail('The game is not installed.')
  const err = await shell.openPath(rec.installPath)
  return err ? fail(err) : ok
}

/**
 * Token đăng nhập truyền cho game: access token Supabase của người chơi (JWT, hết hạn sau ~1 giờ).
 * Game kiểm tra bằng cách gọi Supabase `auth.getUser(token)` hoặc xác minh JWT.
 * Nâng cấp sau: đổi sang mã dùng một lần do Edge Function cấp, vì tham số dòng lệnh có thể bị
 * process khác trên máy đọc được.
 */
async function issueGameToken(): Promise<string | null> {
  return getAccessToken()
}

export async function playGame(gameId: string, win: BrowserWindow | null): Promise<ActionResult> {
  if (running.has(gameId)) return ok
  const state = await getState(gameId)
  if (state.status === 'update-available') return fail('An update is available. Update before playing.')
  if (state.status !== 'installed') return fail('The game is not ready to play.')
  const rec = (await getRecord(gameId))!
  const manifest = await readInstalledManifest(rec.installPath)
  if (!manifest) return fail('Install information is missing. Run "Verify files".')

  let exe: string
  try {
    exe = safeJoin(rec.installPath, manifest.executable)
  } catch (err) {
    return fail((err as Error).message)
  }
  if (!(await stat(exe).catch(() => null))) return fail(`Missing ${manifest.executable}. Run "Verify files".`)

  const token = await issueGameToken()
  if (!token) return fail('Your session has expired. Sign out and sign in again.')

  const child = spawn(exe, [`--oro-token=${token}`], {
    cwd: rec.installPath,
    detached: true,
    stdio: 'ignore',
    windowsHide: false
  })
  const started = await new Promise<ActionResult>((resolveStart) => {
    child.once('spawn', () => resolveStart(ok))
    child.once('error', (err) => resolveStart(fail(`Couldn't start the game: ${err.message}`)))
  })
  if (!started.ok) return started

  running.set(gameId, child)
  await setRecord({ ...rec, lastPlayedAt: new Date().toISOString() })
  child.once('exit', () => {
    running.delete(gameId)
    void publish(gameId)
  })
  child.unref()
  win?.minimize()
  await publish(gameId)
  return ok
}

/**
 * Mở game từ shortcut ngoài Desktop (--oro-launch=<gameId>). Nếu không chơi được ngay
 * (chưa đăng nhập, có bản cập nhật…) thì mở launcher ở trang game và báo lý do.
 */
export async function launchFromShortcut(gameId: string, showGamePage: (path: string) => void): Promise<void> {
  if (!/^[a-z0-9][a-z0-9-]{1,48}$/.test(gameId)) return
  await ensureFresh(0).catch(() => undefined)
  const r = await playGame(gameId, null)
  if (!r.ok) {
    showGamePage(`/games/${gameId}`)
    notifyIfAway(`Couldn't launch ${await titleOf(gameId)}`, r.error, `/games/${gameId}`)
  }
}

/** Gọi khi thoát launcher: dừng các lượt tải (file .part được giữ lại để lần sau tải tiếp). */
export function shutdownInstalls(): void {
  for (const a of active.values()) a.job.abort()
}
