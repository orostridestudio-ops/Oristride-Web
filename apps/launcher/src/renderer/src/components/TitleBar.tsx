import { Minus, Square, X } from 'lucide-react'
import { Logo } from './Logo'

export function TitleBar(): React.JSX.Element {
  const w = window.launcher.window
  return (
    <header className="drag flex h-10 shrink-0 items-center justify-between border-b border-line bg-bg pl-4">
      <div className="flex items-center gap-2 text-sm font-semibold tracking-wide">
        <Logo size={16} />
        <span className="tracking-[0.2em]">OROSTRIDE</span>
      </div>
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
    </header>
  )
}

function WinButton(props: {
  label: string
  onClick: () => void
  danger?: boolean
  children: React.ReactNode
}): React.JSX.Element {
  return (
    <button
      aria-label={props.label}
      title={props.label}
      onClick={props.onClick}
      className={`grid h-full w-12 place-items-center text-muted transition-colors hover:text-white ${
        props.danger ? 'hover:bg-red-600' : 'hover:bg-white/10'
      }`}
    >
      {props.children}
    </button>
  )
}
