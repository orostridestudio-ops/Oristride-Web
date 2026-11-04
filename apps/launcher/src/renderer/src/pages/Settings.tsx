import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { FolderOpen, HardDrive } from 'lucide-react'
import type { AppInfo, AppSettings } from '@shared/ipc'
import { useCatalog } from '../state/catalog'
import { formatBytes } from '../lib/format'
import { isBusy } from '../lib/installStatus'

export default function Settings(): React.JSX.Element {
  const [info, setInfo] = useState<AppInfo | null>(null)
  const [settings, setSettings] = useState<AppSettings | null>(null)
  const [error, setError] = useState<string | null>(null)
  const { games, installs } = useCatalog()

  const installedGames = games.filter((g) => installs[g.id]?.installedVersion)
  // Đọc lại dung lượng trống khi danh sách game đã cài thay đổi (không phải mỗi tick tiến trình).
  const installedKey = installedGames.map((g) => `${g.id}@${installs[g.id]?.installedVersion}`).join(',')

  useEffect(() => {
    void window.launcher.app.info().then(setInfo)
    void window.launcher.settings.get().then(setSettings)
  }, [installedKey])

  const totalInstalled = installedGames.reduce((s, g) => s + (installs[g.id]?.installedSize ?? 0), 0)

  const uninstall = async (id: string): Promise<void> => {
    setError(null)
    const r = await window.launcher.install.uninstall(id)
    if (!r.ok) setError(r.error)
  }

  return (
    <div className="mx-auto max-w-3xl p-6">
      <h1 className="mb-6 font-display text-3xl font-bold">Cài đặt</h1>

      <section className="mb-6 rounded-xl border border-line bg-panel p-5">
        <h2 className="mb-1 font-semibold">Thư mục cài game</h2>
        <p className="mb-4 text-sm text-muted">Game cài mới sẽ được đặt ở đây. Game đã cài giữ nguyên chỗ cũ.</p>
        <div className="flex gap-3">
          <input
            readOnly
            value={settings?.installRoot ?? ''}
            className="flex-1 rounded-lg border border-line bg-bg px-3 py-2 text-sm text-muted"
          />
          <button
            onClick={() => void window.launcher.settings.chooseInstallRoot().then(setSettings)}
            className="rounded-lg bg-white/10 px-4 text-sm hover:bg-white/20"
          >
            Đổi thư mục
          </button>
        </div>
        <div className="mt-3 flex items-center gap-2 text-xs text-muted">
          <HardDrive size={14} />
          Còn trống {settings?.freeBytes != null ? formatBytes(settings.freeBytes) : '—'} trên ổ này
        </div>
      </section>

      <section className="mb-6 rounded-xl border border-line bg-panel p-5">
        <h2 className="mb-3 font-semibold">Khi đóng cửa sổ</h2>
        <label className="flex cursor-pointer items-start gap-3">
          <button
            type="button"
            role="switch"
            aria-checked={settings?.closeToTray ?? true}
            onClick={() =>
              void window.launcher.settings.update({ closeToTray: !(settings?.closeToTray ?? true) }).then(setSettings)
            }
            className={`relative mt-0.5 h-5 w-9 shrink-0 rounded-full transition ${settings?.closeToTray ?? true ? 'bg-brand' : 'bg-white/15'}`}
          >
            <span
              className={`absolute top-0.5 size-4 rounded-full bg-white transition-all ${settings?.closeToTray ?? true ? 'left-[18px]' : 'left-0.5'}`}
            />
          </button>
          <span>
            <span className="block text-sm font-medium">Thu nhỏ xuống khay hệ thống thay vì thoát</span>
            <span className="block text-xs text-muted">
              Launcher chạy nền để báo khi có bản cập nhật. Khi đang tải game, launcher luôn chạy nền cho tới khi tải xong.
              Thoát hẳn: menu tài khoản → Thoát launcher, hoặc chuột phải biểu tượng ở khay.
            </span>
          </span>
        </label>
      </section>

      <section className="mb-6 rounded-xl border border-line bg-panel p-5">
        <div className="mb-3 flex items-baseline justify-between">
          <h2 className="font-semibold">Game đã cài</h2>
          <span className="text-xs text-muted">Tổng {formatBytes(totalInstalled)}</span>
        </div>
        {installedGames.length === 0 && <p className="text-sm text-muted">Chưa cài game nào.</p>}
        <ul className="flex flex-col divide-y divide-line">
          {installedGames.map((g) => {
            const s = installs[g.id]!
            const busy = isBusy(s.status) || s.status === 'running'
            return (
              <li key={g.id} className="flex items-center gap-4 py-3">
                <div className="size-10 shrink-0 rounded-lg" style={{ background: g.accent }} />
                <div className="min-w-0 flex-1">
                  <Link to={`/games/${g.id}`} className="font-medium hover:underline">
                    {g.title}
                  </Link>
                  <div className="truncate text-xs text-muted" title={s.installPath}>
                    v{s.installedVersion} · {formatBytes(s.installedSize ?? 0)} · {s.installPath}
                  </div>
                </div>
                <button
                  title="Mở thư mục"
                  onClick={() => void window.launcher.install.openFolder(g.id)}
                  className="rounded-lg p-2 text-muted hover:bg-white/10 hover:text-white"
                >
                  <FolderOpen size={16} />
                </button>
                <button
                  disabled={busy}
                  onClick={() => void uninstall(g.id)}
                  className="rounded-lg px-3 py-1.5 text-sm text-red-300 hover:bg-red-500/15 disabled:opacity-40"
                >
                  Gỡ
                </button>
              </li>
            )
          })}
        </ul>
        {error && <div className="mt-3 rounded-lg bg-red-500/15 px-3 py-2 text-xs text-red-300">{error}</div>}
      </section>

      <section className="rounded-xl border border-line bg-panel p-5 text-sm">
        <h2 className="mb-3 font-semibold">Về launcher</h2>
        <div className="text-muted">
          Phiên bản {info?.version ?? '…'} · {info?.platform} · {info?.isPackaged ? 'Bản phát hành' : 'Chế độ phát triển'}
        </div>
        <div className="mt-1 text-xs text-muted">Máy chủ game: {info?.cdnUrl}</div>
      </section>
    </div>
  )
}
