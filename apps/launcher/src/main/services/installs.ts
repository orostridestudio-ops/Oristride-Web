import { spawn, type ChildProcess } from 'node:child_process'
import { mkdir, rm, rmdir, stat } from 'node:fs/promises'
import { join, parse, resolve } from 'node:path'
import { BrowserWindow, dialog, shell } from 'electron'
import type { InstallState } from '@shared/catalog'
import type { ActionResult } from '@shared/ipc'
import { IPC } from '@shared/ipc'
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
import { getInstallRoot } from './settings'
import { getAccessToken } from './auth'

type JobKind = 'install' | 'verify'

interface ActiveJob {
  job: PatchJob
  kind: JobKind
  installPath: string
  isFreshInstall: boolean
  cancelRequested: boolean
  state: InstallState
}

/** Job đang chạy, theo game. */
const active = new Map<string, ActiveJob>()
/** Job đã dừng (tạm dừng hoặc lỗi) và có thể tiếp tục, theo game. */
const halted = new Map<string, InstallState & { installPath: string; isFreshInstall: boolean }>()
/** Game đang chạy (process con của launcher). */
const running = new Map<string, ChildProcess>()

const ok: ActionResult = { ok: true }
const fail = (error: string): ActionResult => ({ ok: false, error })

function broadcast(state: InstallState): void {
  for (const win of BrowserWindow.getAllWindows()) win.webContents.send(IPC.installStateChanged, state)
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
    installedSize: rec.size
  }
}

export async function getState(gameId: string): Promise<InstallState> {
  const a = active.get(gameId)
  if (a) return a.state
  const base = await baseState(gameId)
  if (running.has(gameId)) return { ...base, status: 'running' }
  const h = halted.get(gameId)
  if (h) {
    const { installPath: _p, isFreshInstall: _f, ...state } = h
    return { ...base, ...state, installedVersion: base.installedVersion, installedSize: base.installedSize }
  }
  return base
}

async function publish(gameId: string): Promise<void> {
  broadcast(await getState(gameId))
}

export async function getInstallStates(): Promise<InstallState[]> {
  await ensureFresh()
  const games = await getGames()
  return Promise.all(games.map((g) => getState(g.id)))
}

function phaseToStatus(p: PatchProgress): InstallState['status'] {
  if (p.phase === 'checking') return 'verifying'
  if (p.phase === 'installing') return 'installing'
  return 'downloading'
}

function friendlyError(err: unknown): string {
  if (err instanceof CdnError) return err.message
  const e = err as NodeJS.ErrnoException
  if (e?.code === 'EPERM' || e?.code === 'EACCES') return `Không có quyền ghi vào thư mục cài (${e.path ?? ''}). Hãy chọn thư mục khác trong Cài đặt.`
  if (e?.code === 'ENOSPC') return 'Ổ đĩa đã đầy.'
  if (e?.message?.includes('fetch failed')) return 'Mất kết nối tới máy chủ game.'
  return e?.message ?? String(err)
}

async function runJob(
  gameId: string,
  kind: JobKind,
  installPath: string,
  isFreshInstall: boolean,
  target: GameManifest,
  installed: GameManifest | null
): Promise<void> {
  const prev = await baseState(gameId)
  const entry: ActiveJob = {
    kind,
    installPath,
    isFreshInstall,
    cancelRequested: false,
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
    const rec: InstallRecord = {
      gameId,
      version: target.version,
      installPath,
      size: target.totalSize,
      installedAt: new Date().toISOString()
    }
    await setRecord(rec)
    console.log(`[installs] ${gameId} ${kind} xong:`, result)
  } catch (err) {
    if (isAbortError(err) && entry.cancelRequested) {
      await cleanupCancelled(installPath, isFreshInstall)
    } else if (isAbortError(err)) {
      halted.set(gameId, { ...entry.state, status: 'paused', speed: 0, installPath, isFreshInstall })
    } else {
      console.error(`[installs] ${gameId} ${kind} lỗi:`, err)
      halted.set(gameId, {
        ...entry.state,
        status: 'error',
        speed: 0,
        error: friendlyError(err),
        installPath,
        isFreshInstall
      })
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

export async function startInstall(gameId: string): Promise<ActionResult> {
  if (active.has(gameId)) return ok
  if (running.has(gameId)) return fail('Game đang chạy. Hãy tắt game trước.')
  if (halted.get(gameId)?.job === 'verify') return verifyGame(gameId)

  const game = await getGame(gameId)
  if (!game) return fail('Không tìm thấy game.')

  let target: GameManifest
  try {
    target = await fetchManifest(await fetchLatest(gameId))
    setLatestManifest(target)
  } catch (err) {
    return fail(friendlyError(err))
  }

  const rec = await getRecord(gameId)
  const installPath = rec?.installPath ?? halted.get(gameId)?.installPath ?? join(await getInstallRoot(), folderNameFor(game.title))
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
  void runJob(gameId, 'install', installPath, !rec, target, installed)
  return ok
}

export async function verifyGame(gameId: string): Promise<ActionResult> {
  if (active.has(gameId)) return fail('Game đang được tải hoặc kiểm tra.')
  if (running.has(gameId)) return fail('Game đang chạy. Hãy tắt game trước.')
  const rec = await getRecord(gameId)
  if (!rec) return fail('Game chưa được cài.')
  const installed = await readInstalledManifest(rec.installPath)
  if (!installed) return fail('Không tìm thấy thông tin bản cài. Hãy gỡ và cài lại game.')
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

export async function uninstallGame(gameId: string, win: BrowserWindow | null): Promise<ActionResult> {
  if (active.has(gameId)) return fail('Hãy dừng việc tải trước khi gỡ.')
  if (running.has(gameId)) return fail('Game đang chạy. Hãy tắt game trước.')
  const rec = await getRecord(gameId)
  if (!rec) return fail('Game chưa được cài.')
  const game = await getGame(gameId)

  const opts = {
    type: 'warning' as const,
    buttons: ['Gỡ cài đặt', 'Huỷ'],
    defaultId: 1,
    cancelId: 1,
    title: 'Gỡ cài đặt',
    message: `Gỡ ${game?.title ?? gameId}?`,
    detail: `Toàn bộ thư mục sau sẽ bị xoá:\n${rec.installPath}`
  }
  const { response } = win ? await dialog.showMessageBox(win, opts) : await dialog.showMessageBox(opts)
  if (response !== 0) return ok

  // An toàn: chỉ xoá thư mục do launcher cài (có .oro/manifest.json), không bao giờ xoá gốc ổ đĩa
  // hay chính thư mục cha chứa mọi game.
  const target = resolve(rec.installPath)
  const isRoot = parse(target).root === target
  const isInstallRoot = target === resolve(await getInstallRoot())
  const hasMarker = await stat(join(target, META_DIR, 'manifest.json')).then(
    () => true,
    () => false
  )
  if (isRoot || isInstallRoot) return fail(`Từ chối xoá thư mục ${target}.`)
  if (hasMarker) {
    try {
      await rm(target, { recursive: true, force: true, maxRetries: 3 })
    } catch (err) {
      return fail(friendlyError(err))
    }
  }
  await removeRecord(gameId)
  halted.delete(gameId)
  await publish(gameId)
  return ok
}

export async function openInstallFolder(gameId: string): Promise<ActionResult> {
  const rec = await getRecord(gameId)
  if (!rec) return fail('Game chưa được cài.')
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
  if (state.status === 'update-available') return fail('Có bản cập nhật mới. Hãy cập nhật trước khi chơi.')
  if (state.status !== 'installed') return fail('Game chưa sẵn sàng để chơi.')
  const rec = (await getRecord(gameId))!
  const manifest = await readInstalledManifest(rec.installPath)
  if (!manifest) return fail('Không tìm thấy thông tin bản cài. Hãy chạy "Kiểm tra file".')

  let exe: string
  try {
    exe = safeJoin(rec.installPath, manifest.executable)
  } catch (err) {
    return fail((err as Error).message)
  }
  if (!(await stat(exe).catch(() => null))) return fail(`Thiếu file chạy ${manifest.executable}. Hãy chạy "Kiểm tra file".`)

  const token = await issueGameToken()
  if (!token) return fail('Phiên đăng nhập đã hết hạn. Hãy đăng xuất rồi đăng nhập lại.')

  const child = spawn(exe, [`--oro-token=${token}`], {
    cwd: rec.installPath,
    detached: true,
    stdio: 'ignore',
    windowsHide: false
  })
  const started = await new Promise<ActionResult>((resolveStart) => {
    child.once('spawn', () => resolveStart(ok))
    child.once('error', (err) => resolveStart(fail(`Không mở được game: ${err.message}`)))
  })
  if (!started.ok) return started

  running.set(gameId, child)
  child.once('exit', () => {
    running.delete(gameId)
    void publish(gameId)
  })
  child.unref()
  win?.minimize()
  await publish(gameId)
  return ok
}

/** Gọi khi thoát launcher: dừng các lượt tải (file .part được giữ lại để lần sau tải tiếp). */
export function shutdownInstalls(): void {
  for (const a of active.values()) a.job.abort()
}
