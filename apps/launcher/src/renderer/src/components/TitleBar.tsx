import { Minus, Square, X } from 'lucide-react'
import { Logo } from './Logo'

/** Thanh tiêu đề có logo — màn hình đăng nhập. */
export function TitleBar(): React.JSX.Element {
  return (
    <header className="drag flex h-10 shrink-0 items-center justify-between border-b border-line bg-bg pl-4">
      <div className="flex items-center gap-2 text-sm font-semibold tracking-wide">
        <Logo size={16} />
        <span className="tracking-[0.2em]">OROSTRIDE</span>
      </div>
      <WindowControls />
    </header>
  )
}

/**
 * Dải kéo cửa sổ trong suốt nằm đè lên đầu vùng nội dung (ảnh game tràn lên tới mép trên).
 * Nội dung trang không đặt nút bấm trong 40px trên cùng.
 */
export function WindowBar(): React.JSX.Element {
  return (
    <div className="drag absolute inset-x-0 top-0 z-30 flex h-10 justify-end">
      <WindowControls />
    </div>
  )
}

function WindowControls(): React.JSX.Element {
  const w = window.launcher.window
  return (
    <div className="no-drag flex h-full">
      <WinButton label="Minimize" onClick={w.minimize}>
        <Minus size={16} />
      </WinButton>
      <WinButton label="Maximize" onClick={w.toggleMaximize}>
        <Square size={12} />
      </WinButton>
      <WinButton label="Close" onClick={w.close} danger>
        <X size={16} />
      </WinButton>
    </div>
  )
}

function WinButton(props: { label: string; onClick: () => void; danger?: boolean; children: React.ReactNode }): React.JSX.Element {
  return (
    <button
      aria-label={props.label}
      title={props.label}
      onClick={props.onClick}
      className={`grid h-full w-12 place-items-center text-white/60 transition-colors hover:text-white ${
        props.danger ? 'hover:bg-red-600' : 'hover:bg-white/10'
      }`}
    >
      {props.children}
    </button>
  )
}
