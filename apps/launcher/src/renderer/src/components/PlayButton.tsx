import { useState } from 'react'
import { Download, Pause, Play, RefreshCw } from 'lucide-react'
import type { InstallState } from '@shared/catalog'
import { formatBytes } from '../lib/format'

/**
 * Nút hành động chính: Tải về / Cập nhật / Chơi / thanh tiến trình.
 * Khung hiện tại mới hiển thị trạng thái; hành động sẽ nối với downloader ở bước sau.
 */
export function PlayButton({
  state,
  size = 'lg'
}: {
  state?: InstallState
  size?: 'lg' | 'md'
}): React.JSX.Element {
  const [notice, setNotice] = useState<string | null>(null)
  const status = state?.status ?? 'not-installed'
  const sizing = size === 'lg' ? 'h-14 min-w-56 px-8 text-lg' : 'h-11 min-w-40 px-5 text-sm'

  if (status === 'downloading' || status === 'paused' || status === 'verifying') {
    const pct = Math.round((state?.progress ?? 0) * 100)
    return (
      <div className={`flex flex-col justify-center gap-2 rounded-xl bg-panel-2 ${sizing}`}>
        <div className="flex items-center justify-between text-xs text-muted">
          <span>
            {status === 'verifying' ? 'Đang kiểm tra file…' : status === 'paused' ? 'Đã tạm dừng' : 'Đang tải'}{' '}
            {pct}%
          </span>
          {state?.speed ? <span>{formatBytes(state.speed)}/s</span> : null}
          <Pause size={14} />
        </div>
        <div className="h-1.5 overflow-hidden rounded-full bg-white/10">
          <div className="h-full bg-brand transition-[width]" style={{ width: `${pct}%` }} />
        </div>
      </div>
    )
  }

  const { label, Icon } =
    status === 'installed'
      ? { label: 'CHƠI', Icon: Play }
      : status === 'update-available'
        ? { label: 'CẬP NHẬT', Icon: RefreshCw }
        : { label: 'TẢI VỀ', Icon: Download }

  return (
    <div className="flex flex-col gap-2">
      <button
        onClick={() => setNotice('Chức năng tải / chơi sẽ được nối ở bước tiếp theo.')}
        className={`inline-flex items-center justify-center gap-3 rounded-xl bg-brand font-display font-bold tracking-wider text-white shadow-lg shadow-brand/30 transition hover:-translate-y-0.5 hover:bg-brand-hover active:translate-y-0 ${sizing}`}
      >
        <Icon size={size === 'lg' ? 22 : 18} fill={status === 'installed' ? 'currentColor' : 'none'} />
        {label}
      </button>
      {notice && <span className="text-xs text-muted">{notice}</span>}
    </div>
  )
}
