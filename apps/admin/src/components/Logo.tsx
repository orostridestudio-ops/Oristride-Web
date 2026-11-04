export function Logo({ size = 18 }: { size?: number }): React.JSX.Element {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M19.36 7.75 A8.5 8.5 0 1 0 19.36 16.25" stroke="#f5b83d" strokeWidth="3" strokeLinecap="round" />
      <path d="M10 8 L14.5 12 L10 16" stroke="#ff5a36" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}
