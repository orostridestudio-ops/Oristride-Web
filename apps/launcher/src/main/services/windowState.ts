import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { app, type BrowserWindow } from 'electron'

/** Nhớ kích thước / vị trí / phóng to của cửa sổ giữa các lần mở launcher. */
interface WindowState {
  x?: number
  y?: number
  width: number
  height: number
  maximized: boolean
}

const file = (): string => join(app.getPath('userData'), 'window-state.json')

export async function loadWindowState(): Promise<WindowState | null> {
  try {
    const s = JSON.parse(await readFile(file(), 'utf8')) as WindowState
    return s.width >= 800 && s.height >= 500 ? s : null
  } catch {
    return null
  }
}

export function trackWindowState(win: BrowserWindow): void {
  let timer: NodeJS.Timeout | undefined
  const save = (): void => {
    clearTimeout(timer)
    timer = setTimeout(() => {
      if (win.isDestroyed() || win.isMinimized()) return
      const b = win.getNormalBounds()
      const state: WindowState = { x: b.x, y: b.y, width: b.width, height: b.height, maximized: win.isMaximized() }
      void mkdir(app.getPath('userData'), { recursive: true }).then(() => writeFile(file(), JSON.stringify(state)))
    }, 500)
  }
  win.on('resize', save)
  win.on('move', save)
  win.on('maximize', save)
  win.on('unmaximize', save)
}
