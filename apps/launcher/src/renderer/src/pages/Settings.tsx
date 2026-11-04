import { useEffect, useState } from 'react'
import type { AppInfo } from '@shared/ipc'

export default function Settings(): React.JSX.Element {
  const [info, setInfo] = useState<AppInfo | null>(null)

  useEffect(() => {
    void window.launcher.app.info().then(setInfo)
  }, [])

  return (
    <div className="mx-auto max-w-3xl p-6">
      <h1 className="mb-6 font-display text-3xl font-bold">Cài đặt</h1>

      <section className="mb-6 rounded-xl border border-line bg-panel p-5">
        <h2 className="mb-1 font-semibold">Thư mục cài game</h2>
        <p className="mb-4 text-sm text-muted">Nơi lưu các game được tải về.</p>
        <div className="flex gap-3">
          <input
            readOnly
            value={'C:\\Orostride Games'}
            className="flex-1 rounded-lg border border-line bg-bg px-3 py-2 text-sm text-muted"
          />
          <button disabled className="rounded-lg bg-white/10 px-4 text-sm text-muted" title="Sắp có">
            Đổi thư mục
          </button>
        </div>
      </section>

      <section className="mb-6 rounded-xl border border-line bg-panel p-5">
        <h2 className="mb-1 font-semibold">Game đã cài</h2>
        <p className="text-sm text-muted">Xem dung lượng và gỡ game — sẽ có khi xong module cài đặt.</p>
      </section>

      <section className="rounded-xl border border-line bg-panel p-5 text-sm">
        <h2 className="mb-3 font-semibold">Về launcher</h2>
        <div className="text-muted">
          Phiên bản {info?.version ?? '…'} · {info?.platform} · {info?.isPackaged ? 'Bản phát hành' : 'Chế độ phát triển'}
        </div>
      </section>
    </div>
  )
}
