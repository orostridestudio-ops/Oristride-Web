import type { ReactNode } from 'react'

export const inputClass =
  'w-full rounded-lg border border-line bg-bg px-3 py-2 text-sm outline-none transition focus:border-brand disabled:opacity-50'

export function Field({ label, hint, children }: { label: string; hint?: ReactNode; children: ReactNode }): React.JSX.Element {
  return (
    <label className="block">
      <div className="mb-1.5 text-xs font-semibold text-muted uppercase">{label}</div>
      {children}
      {hint && <div className="mt-1 text-xs text-muted">{hint}</div>}
    </label>
  )
}

export function Toggle({
  label,
  hint,
  checked,
  onChange
}: {
  label: string
  hint?: string
  checked: boolean
  onChange(v: boolean): void
}): React.JSX.Element {
  return (
    <label className="flex cursor-pointer items-start gap-3">
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative mt-0.5 h-5 w-9 shrink-0 rounded-full transition ${checked ? 'bg-brand' : 'bg-white/15'}`}
      >
        <span className={`absolute top-0.5 size-4 rounded-full bg-white transition-all ${checked ? 'left-[18px]' : 'left-0.5'}`} />
      </button>
      <span>
        <span className="block text-sm font-medium">{label}</span>
        {hint && <span className="block text-xs text-muted">{hint}</span>}
      </span>
    </label>
  )
}

export function Banner({ kind, children }: { kind: 'error' | 'ok'; children: ReactNode }): React.JSX.Element {
  return (
    <div className={`rounded-lg px-3 py-2 text-sm ${kind === 'error' ? 'bg-red-500/15 text-red-300' : 'bg-green-500/15 text-green-300'}`}>
      {children}
    </div>
  )
}

/** Đổi ISO → giá trị cho <input type="datetime-local"> theo giờ máy. */
export function toLocalInput(iso: string): string {
  const d = new Date(iso)
  const pad = (n: number): string => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}
