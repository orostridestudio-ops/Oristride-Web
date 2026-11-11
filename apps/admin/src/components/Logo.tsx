import icon from '../assets/orostride-studio-icon.svg'

/** Icon Orostride Studio. File gốc dựng bằng `npm run build -w @launcher/branding` — đừng sửa tay. */
export function Logo({ size = 18 }: { size?: number }): React.JSX.Element {
  return <img src={icon} width={size} height={size} alt="" aria-hidden="true" draggable={false} />
}
